import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, CheckCircle2, CircleAlert, Loader2, Plus, RefreshCw, Save, Pencil, X } from 'lucide-react';
import { getSupabase } from '../../../lib/supabaseClient';
import type { LearningCourse, LearningCourseReport, LearningExercise, LearningExerciseType, LearningLesson, LearningLevel } from '../../../types/learning';

type CourseDraft = { title: string; slug: string; description: string; level: LearningLevel };
const emptyCourse: CourseDraft = { title: '', slug: '', description: '', level: 'beginner' };
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const emptyLesson = { course_id: '', title: '', slug: '', summary: '', lesson_order: '1', estimated_minutes: '5', xp_reward: '10', content: '[]' };
const emptyExercise = { lesson_id: '', exercise_type: 'multiple_choice' as LearningExerciseType, prompt: '', options: '[{"id":"a","label":"Option A"},{"id":"b","label":"Option B"}]', explanation: '', points: '1', correct_answer: '"a"' };

export default function LearningManager({ userRole }: { userRole: string }) {
  const [courses, setCourses] = useState<LearningCourse[]>([]);
  const [lessons, setLessons] = useState<LearningLesson[]>([]);
  const [exercises, setExercises] = useState<LearningExercise[]>([]);
  const [courseReports, setCourseReports] = useState<LearningCourseReport[]>([]);
  const [reportsError, setReportsError] = useState('');
  const [courseDraft, setCourseDraft] = useState<CourseDraft>(emptyCourse);
  const [lessonDraft, setLessonDraft] = useState(emptyLesson);
  const [exerciseDraft, setExerciseDraft] = useState(emptyExercise);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const canEdit = ['super_admin', 'admin', 'historian'].includes(userRole);

  async function loadData() {
    const client = getSupabase();
    if (!client) { setError('Supabase is not configured.'); setLoading(false); return; }
    setLoading(true);
    const [courseResult, lessonResult, exercisesResult, reportsResult] = await Promise.all([ 
      client.from('learning_courses').select('*').order('created_at', { ascending: false }),
      client.from('learning_lessons').select('*').order('course_id').order('lesson_order'),
      client.from('learning_exercises').select('id, lesson_id, exercise_order, exercise_type, prompt, options, explanation, points').order('lesson_id').order('exercise_order'),
      client.rpc('get_learning_course_reports')
    ]);
    if (courseResult.error) setError(courseResult.error.message);
    else setCourses((courseResult.data || []) as LearningCourse[]);
    if (lessonResult.error) setError(lessonResult.error.message);
    else setLessons((lessonResult.data || []) as LearningLesson[]);
    if (exercisesResult.error) setError(exercisesResult.error.message);
    else setExercises((exercisesResult.data || []) as LearningExercise[]);
    if (reportsResult.error) setReportsError('Progress reports are unavailable: ' + reportsResult.error.message);
    else { setCourseReports((reportsResult.data || []) as LearningCourseReport[]); setReportsError(''); }
    setLoading(false);
  }

  useEffect(() => { loadData(); }, []);

  const cancelCourseEdit = () => { setEditingCourseId(null); setCourseDraft(emptyCourse); };
  const cancelLessonEdit = () => { setEditingLessonId(null); setLessonDraft(emptyLesson); };

  const editCourse = (course: LearningCourse) => {
    setEditingCourseId(course.id);
    setCourseDraft({ title: course.title, slug: course.slug, description: course.description, level: course.level });
    setError(''); setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const editLesson = (lesson: LearningLesson) => {
    setEditingLessonId(lesson.id);
    setLessonDraft({
      course_id: lesson.course_id,
      title: lesson.title,
      slug: lesson.slug,
      summary: lesson.summary,
      lesson_order: String(lesson.lesson_order),
      estimated_minutes: String(lesson.estimated_minutes),
      xp_reward: String(lesson.xp_reward),
      content: JSON.stringify(lesson.content, null, 2)
    });
    setError(''); setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveCourse = async (event: FormEvent) => {
    event.preventDefault();
    const client = getSupabase();
    if (!client || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    const payload = {
      title: courseDraft.title.trim(),
      slug: slugify(courseDraft.slug),
      description: courseDraft.description.trim(),
      level: courseDraft.level
    };
    const result = editingCourseId
      ? await client.from('learning_courses').update({ ...payload, status: 'draft', published_at: null }).eq('id', editingCourseId)
      : await (async () => {
          const { data: authData } = await client.auth.getUser();
          return client.from('learning_courses').insert({ ...payload, created_by: authData.user?.id || null });
        })();
    if (result.error) setError(result.error.message);
    else {
      setMessage(editingCourseId ? 'Course updated and returned to draft for review.' : 'Draft course created. Add lessons before publishing.');
      cancelCourseEdit();
      await loadData();
    }
    setSaving(false);
  };

  const saveLesson = async (event: FormEvent) => {
    event.preventDefault();
    const client = getSupabase();
    if (!client || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    let content: unknown;
    try { content = JSON.parse(lessonDraft.content); }
    catch { setError('Lesson content must be valid JSON.'); setSaving(false); return; }
    if (!Array.isArray(content)) { setError('Lesson content must be a JSON array.'); setSaving(false); return; }
    const payload = {
      course_id: lessonDraft.course_id,
      title: lessonDraft.title.trim(),
      slug: slugify(lessonDraft.slug),
      summary: lessonDraft.summary.trim(),
      lesson_order: Number(lessonDraft.lesson_order),
      estimated_minutes: Number(lessonDraft.estimated_minutes),
      xp_reward: Number(lessonDraft.xp_reward),
      content
    };
    const result = editingLessonId
      ? await client.from('learning_lessons').update({ ...payload, status: 'draft', published_at: null }).eq('id', editingLessonId)
      : await (async () => {
          const { data: authData } = await client.auth.getUser();
          return client.from('learning_lessons').insert({ ...payload, created_by: authData.user?.id || null });
        })();
    if (result.error) setError(result.error.message);
    else {
      setMessage(editingLessonId ? 'Lesson updated and returned to draft for review.' : 'Draft lesson created. Add exercises and review its content.');
      const selectedCourse = lessonDraft.course_id;
      cancelLessonEdit();
      setLessonDraft({ ...emptyLesson, course_id: selectedCourse });
      await loadData();
    }
    setSaving(false);
  };

  const createExercise = async (event: FormEvent) => {
    event.preventDefault();
    const client = getSupabase();
    if (!client || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    let options: unknown, correctAnswer: unknown;
    try { options = JSON.parse(exerciseDraft.options); correctAnswer = JSON.parse(exerciseDraft.correct_answer); }
    catch { setError('Options and correct answer must both be valid JSON.'); setSaving(false); return; }
    if (!Array.isArray(options)) { setError('Exercise options must be a JSON array.'); setSaving(false); return; }
    const { count: existingExerciseCount, error: countError } = await client
      .from('learning_exercises').select('id', { count: 'exact', head: true }).eq('lesson_id', exerciseDraft.lesson_id);
    if (countError) { setError(countError.message); setSaving(false); return; }
    const { data: exercise, error: insertError } = await client.from('learning_exercises').insert({
      lesson_id: exerciseDraft.lesson_id,
      exercise_order: (existingExerciseCount || 0) + 1,
      exercise_type: exerciseDraft.exercise_type,
      prompt: exerciseDraft.prompt.trim(),
      options,
      explanation: exerciseDraft.explanation.trim(),
      points: Number(exerciseDraft.points)
    }).select('id').single();
    if (insertError || !exercise) {
      setError(insertError?.message || 'Could not create exercise.');
      setSaving(false); return;
    }
    const { error: keyError } = await client.from('learning_answer_keys').insert({
      exercise_id: exercise.id, correct_answer: correctAnswer
    });
    if (keyError) {
      await client.from('learning_exercises').delete().eq('id', exercise.id);
      setError('Answer key could not be saved; the incomplete exercise was rolled back. ' + keyError.message);
    } else {
      setExerciseDraft({ ...emptyExercise, lesson_id: exerciseDraft.lesson_id });
      setMessage('Exercise and private answer key saved.');
    }
    setSaving(false);
  };


  const editExercise = async (exercise: LearningExercise) => {
    const client = getSupabase();
    if (!client) return;
    setSaving(true); setError(''); setMessage('');
    const { data: key, error: keyError } = await client.from('learning_answer_keys')
      .select('correct_answer').eq('exercise_id', exercise.id).maybeSingle();
    if (keyError || !key) {
      setError(keyError?.message || 'Answer key unavailable; exercise cannot be safely edited.');
      setSaving(false); return;
    }
    setEditingExerciseId(exercise.id);
    setExerciseDraft({
      lesson_id: exercise.lesson_id,
      exercise_type: exercise.exercise_type,
      prompt: exercise.prompt,
      options: JSON.stringify(exercise.options, null, 2),
      explanation: exercise.explanation,
      points: String(exercise.points),
      correct_answer: JSON.stringify(key.correct_answer, null, 2)
    });
    setSaving(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelExerciseEdit = () => {
    setEditingExerciseId(null);
    setExerciseDraft(emptyExercise);
  };

  const updateExercise = async (event: FormEvent) => {
    event.preventDefault();
    const client = getSupabase();
    if (!client || !editingExerciseId || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    let options: unknown, correctAnswer: unknown;
    try {
      options = JSON.parse(exerciseDraft.options);
      correctAnswer = JSON.parse(exerciseDraft.correct_answer);
    } catch {
      setError('Options and correct answer must both be valid JSON.');
      setSaving(false); return;
    }
    if (!Array.isArray(options)) {
      setError('Exercise options must be a JSON array.');
      setSaving(false); return;
    }
    const selectedExercise = exercises.find(item => item.id === editingExerciseId);
    const parentLesson = selectedExercise && lessons.find(item => item.id === selectedExercise.lesson_id);
    if (!selectedExercise || !parentLesson) {
      setError('The exercise or its lesson could not be found. Refresh and try again.');
      setSaving(false); return;
    }
    if (parentLesson.status === 'published') {
      const { error: draftError } = await client.from('learning_lessons')
        .update({ status: 'draft', published_at: null }).eq('id', parentLesson.id);
      if (draftError) {
        setError('Could not return the lesson to draft; exercise was not changed. ' + draftError.message);
        setSaving(false); return;
      }
    }
    const { error: exerciseError } = await client.from('learning_exercises').update({
      exercise_type: exerciseDraft.exercise_type,
      prompt: exerciseDraft.prompt.trim(),
      options,
      explanation: exerciseDraft.explanation.trim(),
      points: Number(exerciseDraft.points)
    }).eq('id', editingExerciseId);
    if (exerciseError) {
      setError(exerciseError.message); setSaving(false); return;
    }
    const { error: keyError } = await client.from('learning_answer_keys').upsert({
      exercise_id: editingExerciseId,
      correct_answer: correctAnswer,
      updated_at: new Date().toISOString()
    }, { onConflict: 'exercise_id' });
    if (keyError) {
      setError('Exercise fields saved, but answer-key update failed. The lesson remains a draft; repair the answer key before republishing: ' + keyError.message);
    } else {
      setMessage('Exercise and private answer key updated. The lesson is a draft and requires review before republishing.');
      cancelExerciseEdit();
      await loadData();
    }
    setSaving(false);
  };

  const toggleCoursePublication = async (course: LearningCourse) => {
    const client = getSupabase();
    if (!client || !canEdit) return;
    setSaving(true); setError(''); setMessage('');
    const nextStatus = course.status === 'published' ? 'draft' : 'published';
    const { error: updateError } = await client.from('learning_courses').update({
      status: nextStatus, published_at: nextStatus === 'published' ? new Date().toISOString() : null
    }).eq('id', course.id);
    if (updateError) setError(updateError.message);
    else { setMessage(nextStatus === 'published' ? 'Course published.' : 'Course returned to draft.'); await loadData(); }
    setSaving(false);
  };

  const toggleLessonPublication = async (lesson: LearningLesson) => {
    const client = getSupabase();
    if (!client || !canEdit) return;
    const nextStatus = lesson.status === 'published' ? 'draft' : 'published';
    if (nextStatus === 'published') {
      const { count, error: countError } = await client.from('learning_exercises')
        .select('id', { count: 'exact', head: true }).eq('lesson_id', lesson.id);
      if (countError || !count || lesson.content.length === 0) {
        setError(countError?.message || 'Add lesson content and at least one exercise before publishing.');
        return;
      }
    }
    setSaving(true); setError(''); setMessage('');
    const { error: updateError } = await client.from('learning_lessons').update({
      status: nextStatus, published_at: nextStatus === 'published' ? new Date().toISOString() : null
    }).eq('id', lesson.id);
    if (updateError) setError(updateError.message);
    else { setMessage(nextStatus === 'published' ? 'Lesson published.' : 'Lesson returned to draft.'); await loadData(); }
    setSaving(false);
  };

  if (!canEdit) return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">Your role cannot manage learning content.</div>;

  const fieldClass = 'rounded-xl border border-slate-300 px-3 py-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-widest text-indigo-500">Curriculum studio</p><h1 className="mt-1 text-2xl font-black text-slate-900 dark:text-white">Lukenye Learning</h1><p className="mt-1 text-sm text-slate-500">Create, revise and publish structured courses, lessons and reviewed exercises.</p></div>
        <button onClick={loadData} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"><RefreshCw className="h-4 w-4" /> Refresh</button>
      </div>
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><strong>Publishing rule:</strong> only publish language material after a competent Lukenye speaker has checked the wording, meaning, examples and audio. Editing published material automatically returns it to draft so the revised version is reviewed before going live.</div>
      {error && <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><CircleAlert className="h-4 w-4 shrink-0" />{error}</div>}
      {message && <div role="status" className="flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" />{message}</div>}
      {loading ? <div className="flex items-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" />Loading curriculum…</div> : (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"><Plus className="h-4 w-4" /> {editingCourseId ? 'Edit course' : 'Create course'}</h2>{editingCourseId && <button type="button" onClick={cancelCourseEdit} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><X className="h-4 w-4" /> Cancel</button>}</div>
            <form onSubmit={saveCourse} className="mt-4 grid gap-3 md:grid-cols-2">
              <input required value={courseDraft.title} onChange={e => setCourseDraft({ ...courseDraft, title: e.target.value, slug: courseDraft.slug === slugify(courseDraft.title) ? slugify(e.target.value) : courseDraft.slug })} placeholder="Course title" className={fieldClass} />
              <input required value={courseDraft.slug} onChange={e => setCourseDraft({ ...courseDraft, slug: e.target.value })} placeholder="course-slug" className={fieldClass} />
              <input value={courseDraft.description} onChange={e => setCourseDraft({ ...courseDraft, description: e.target.value })} placeholder="Short course description" className={fieldClass + ' md:col-span-2'} />
              <select value={courseDraft.level} onChange={e => setCourseDraft({ ...courseDraft, level: e.target.value as LearningLevel })} className={fieldClass}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>
              <button disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" /> {editingCourseId ? 'Save changes' : 'Save draft course'}</button>
            </form>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white"><BookOpen className="h-4 w-4" /> {editingLessonId ? 'Edit lesson' : 'Add lesson'}</h2>{editingLessonId && <button type="button" onClick={cancelLessonEdit} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><X className="h-4 w-4" /> Cancel</button>}</div>
            <form onSubmit={saveLesson} className="mt-4 grid gap-3 md:grid-cols-2">
              <select required value={lessonDraft.course_id} onChange={e => setLessonDraft({ ...lessonDraft, course_id: e.target.value, lesson_order: String(lessons.filter(item => item.course_id === e.target.value && item.id !== editingLessonId).length + 1) })} className={fieldClass}><option value="">Choose course</option>{courses.map(course => <option key={course.id} value={course.id}>{course.title} ({course.status})</option>)}</select>
              <input required value={lessonDraft.title} onChange={e => setLessonDraft({ ...lessonDraft, title: e.target.value, slug: lessonDraft.slug === slugify(lessonDraft.title) ? slugify(e.target.value) : lessonDraft.slug })} placeholder="Lesson title" className={fieldClass} />
              <input required value={lessonDraft.slug} onChange={e => setLessonDraft({ ...lessonDraft, slug: e.target.value })} placeholder="lesson-slug" className={fieldClass} />
              <input value={lessonDraft.summary} onChange={e => setLessonDraft({ ...lessonDraft, summary: e.target.value })} placeholder="Lesson summary" className={fieldClass} />
              <div className="grid grid-cols-3 gap-2"><input type="number" min="1" value={lessonDraft.lesson_order} onChange={e => setLessonDraft({ ...lessonDraft, lesson_order: e.target.value })} aria-label="Lesson order" className={'min-w-0 ' + fieldClass} /><input type="number" min="1" max="120" value={lessonDraft.estimated_minutes} onChange={e => setLessonDraft({ ...lessonDraft, estimated_minutes: e.target.value })} aria-label="Estimated minutes" className={'min-w-0 ' + fieldClass} /><input type="number" min="0" max="1000" value={lessonDraft.xp_reward} onChange={e => setLessonDraft({ ...lessonDraft, xp_reward: e.target.value })} aria-label="XP reward" className={'min-w-0 ' + fieldClass} /></div>
              <textarea required rows={5} value={lessonDraft.content} onChange={e => setLessonDraft({ ...lessonDraft, content: e.target.value })} placeholder="Lesson content JSON array" className={fieldClass + ' font-mono text-xs md:col-span-2'} />
              <button disabled={saving || !courses.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" /> {editingLessonId ? 'Save changes' : 'Save draft lesson'}</button>
            </form>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-slate-900 dark:text-white">{editingExerciseId ? 'Edit exercise and answer key' : 'Add exercise and answer key'}</h2>{editingExerciseId && <button type="button" onClick={cancelExerciseEdit} className="text-xs font-semibold text-slate-500">Cancel edit</button>}</div>
            <form onSubmit={editingExerciseId ? updateExercise : createExercise} className="mt-4 grid gap-3 md:grid-cols-2">
              <select required value={exerciseDraft.lesson_id} onChange={e => setExerciseDraft({ ...exerciseDraft, lesson_id: e.target.value })} className={fieldClass}><option value="">Choose lesson</option>{lessons.map(lesson => <option key={lesson.id} value={lesson.id}>{lesson.title}</option>)}</select>
              <select value={exerciseDraft.exercise_type} onChange={e => setExerciseDraft({ ...exerciseDraft, exercise_type: e.target.value as LearningExerciseType })} className={fieldClass}><option value="multiple_choice">Multiple choice</option><option value="true_false">True / false</option><option value="translation">Translation</option><option value="matching">Matching</option></select>
              <input required value={exerciseDraft.prompt} onChange={e => setExerciseDraft({ ...exerciseDraft, prompt: e.target.value })} placeholder="Question prompt" className={fieldClass + ' md:col-span-2'} />
              <textarea rows={3} value={exerciseDraft.options} onChange={e => setExerciseDraft({ ...exerciseDraft, options: e.target.value })} placeholder="Options JSON array" className={fieldClass + ' font-mono text-xs'} />
              <textarea required rows={3} value={exerciseDraft.correct_answer} onChange={e => setExerciseDraft({ ...exerciseDraft, correct_answer: e.target.value })} placeholder="Correct answer JSON (kept private)" className={fieldClass + ' font-mono text-xs'} />
              <input value={exerciseDraft.explanation} onChange={e => setExerciseDraft({ ...exerciseDraft, explanation: e.target.value })} placeholder="Explanation shown after submission" className={fieldClass} />
              <input type="number" min="1" max="100" value={exerciseDraft.points} onChange={e => setExerciseDraft({ ...exerciseDraft, points: e.target.value })} aria-label="Points" className={fieldClass} />
              <button disabled={saving || !lessons.length} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Save className="h-4 w-4" /> {editingExerciseId ? "Save exercise changes" : "Save exercise"}</button>
            </form>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-slate-900 dark:text-white">Learner progress overview</h2><p className="mt-1 text-xs text-slate-500">Course-level totals only. Individual learner identities and attempts are not shown.</p></div><button type="button" onClick={loadData} disabled={loading} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50">Refresh reports</button></div>
            {reportsError && <p role="alert" className="mt-3 text-sm text-rose-700">{reportsError}</p>}
            <div className="mt-4 space-y-3">
              {courseReports.map(report => <div key={report.course_id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-700"><div className="font-semibold text-slate-900 dark:text-white">{report.course_title}</div>{report.privacy_suppressed ? <p className="mt-2 text-sm text-slate-500">Metrics hidden until at least five learners have participated.</p> : <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-5"><div><div className="text-lg font-bold text-slate-900 dark:text-white">{report.learners_started ?? 0}</div><div className="text-xs text-slate-500">Learners started</div></div><div><div className="text-lg font-bold text-slate-900 dark:text-white">{report.learners_completed_all ?? 0}</div><div className="text-xs text-slate-500">Completed course</div></div><div><div className="text-lg font-bold text-slate-900 dark:text-white">{report.total_attempts ?? 0}</div><div className="text-xs text-slate-500">Attempts</div></div><div><div className="text-lg font-bold text-slate-900 dark:text-white">{report.average_best_score == null ? '—' : `${report.average_best_score}%`}</div><div className="text-xs text-slate-500">Average best score</div></div><div><div className="text-lg font-bold text-slate-900 dark:text-white">{report.total_xp_awarded ?? 0}</div><div className="text-xs text-slate-500">XP awarded</div></div></div>}</div>)}
              {courseReports.length === 0 && !reportsError && <p className="text-sm text-slate-500">No published courses are available for reporting yet.</p>}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="font-bold text-slate-900 dark:text-white">Existing exercises</h2>
            <div className="mt-3 space-y-2">
              {lessons.map(lesson => <div key={lesson.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-700">
                <p className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">{lesson.title}</p>
                {exercises.filter(item => item.lesson_id === lesson.id).map((exercise, index) => <div key={exercise.id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2 dark:border-slate-700">
                  <div><p className="text-sm">{index + 1}. {exercise.prompt}</p><p className="text-xs text-slate-500">{exercise.exercise_type} · {exercise.points} point(s)</p></div>
                  <button type="button" disabled={saving} onClick={() => editExercise(exercise)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold disabled:opacity-50 dark:border-slate-600">Edit</button>
                </div>)}
              </div>)}
            </div>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
            <h2 className="font-bold text-slate-900 dark:text-white">Publication status and curriculum editing</h2>
            <div className="mt-4 space-y-3">
              {courses.map(course => <div key={course.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-700"><div><p className="font-semibold text-slate-900 dark:text-white">{course.title}</p><p className="text-xs text-slate-500">{course.level} · {course.status} · {lessons.filter(lesson => lesson.course_id === course.id).length} lessons</p></div><div className="flex gap-2"><button disabled={saving} onClick={() => editCourse(course)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-600 dark:text-slate-200"><Pencil className="h-3 w-3" /> Edit</button><button disabled={saving || (course.status !== 'published' && !lessons.some(lesson => lesson.course_id === course.id))} onClick={() => toggleCoursePublication(course)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200">{course.status === 'published' ? 'Unpublish course' : 'Publish course'}</button></div></div>)}
              {lessons.map(lesson => <div key={lesson.id} className="ml-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 dark:border-slate-700"><div><p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{lesson.title}</p><p className="text-xs text-slate-500">Lesson · {lesson.status} · {lessons.filter(item => item.course_id === lesson.course_id).findIndex(item => item.id === lesson.id) + 1}</p></div><div className="flex gap-2"><button disabled={saving} onClick={() => editLesson(lesson)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-600 dark:text-slate-200"><Pencil className="h-3 w-3" /> Edit</button><button disabled={saving || !courses.some(course => course.id === lesson.course_id && course.status === 'published')} onClick={() => toggleLessonPublication(lesson)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200">{lesson.status === 'published' ? 'Unpublish lesson' : 'Publish lesson'}</button></div></div>)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
