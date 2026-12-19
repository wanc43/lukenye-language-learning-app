import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, Clock3, Loader2, LockKeyhole, Trophy } from 'lucide-react';
import {
  getMyLearningProgress,
  getPublishedCourses,
  getPublishedCourse,
  getPublishedLesson,
  submitLearningAttempt
} from '../lib/learningService';
import { getSupabase } from '../lib/supabaseClient';
import type {
  LearningAttemptResult,
  LearningCourse,
  LearningExercise,
  LearningLesson,
  LearningProgress
} from '../types/learning';

type Option = { id: string; label: string };

function CourseCatalog() {
  const [courses, setCourses] = useState<LearningCourse[]>([]);
  const [progress, setProgress] = useState<LearningProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const client = getSupabase();
      const { data: sessionData } = client ? await client.auth.getSession() : { data: { session: null } };
      const isSignedIn = Boolean(sessionData.session?.user);
      const [courseResult, progressResult] = await Promise.all([
        getPublishedCourses(),
        isSignedIn ? getMyLearningProgress() : Promise.resolve({ data: [], error: null })
      ]);
      if (!active) return;
      setSignedIn(isSignedIn);
      if (courseResult.error) setError(courseResult.error.message);
      else setCourses(courseResult.data || []);
      if (progressResult.data) setProgress(progressResult.data);
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []);

  const completed = useMemo(() => new Set(progress.filter(item => item.completed_at).map(item => item.lesson_id)), [progress]);

  if (loading) return <LoadingState label="Loading learning paths" />;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-10 max-w-3xl">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-700">Learn Lukenye</p>
        <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">Learn a little. Remember a lot.</h1>
        <p className="mt-4 text-base leading-7 text-slate-600">Short, structured lessons built around language knowledge reviewed by Bakenyi speakers.</p>
      </div>
      {error && <Notice>{error}</Notice>}
      {!signedIn && (
        <div className="mb-7 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="font-semibold text-amber-950">Your lessons are open to explore.</p><p className="text-sm text-amber-800">Sign in to save lesson progress and XP.</p></div>
          <Link to="/login" className="inline-flex items-center justify-center rounded-xl bg-amber-800 px-4 py-2 text-sm font-bold text-white hover:bg-amber-900">Sign in</Link>
        </div>
      )}
      {courses.length === 0 && !error && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">The first course is being prepared</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500">The learning platform is ready for reviewed course material. We will not publish invented translations or unverified language lessons.</p>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {courses.map(course => (
          <article key={course.id} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="h-2 bg-gradient-to-r from-amber-700 via-orange-500 to-emerald-700" />
            <div className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800">{course.level}</span>
                <span className="text-xs font-medium text-slate-400">{course.language_code}</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold text-slate-900">{course.title}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">{course.description}</p>
              <div className="mt-6 flex items-center justify-between">
                <span className="text-xs text-slate-500">Structured language course</span>
                <Link to={`/learn/${course.slug}`} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-700">Open course <ChevronRight className="h-4 w-4" /></Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function CourseDetail({ slug }: { slug: string }) {
  const [course, setCourse] = useState<Awaited<ReturnType<typeof getPublishedCourse>>['data']>(null);
  const [progress, setProgress] = useState<LearningProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const result = await getPublishedCourse(slug);
      const client = getSupabase();
      const { data: sessionData } = client ? await client.auth.getSession() : { data: { session: null } };
      const progressResult = sessionData.session?.user ? await getMyLearningProgress() : { data: [], error: null };
      if (!active) return;
      if (result.error) setError(result.error.message);
      else setCourse(result.data);
      if (progressResult.data) setProgress(progressResult.data);
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [slug]);

  if (loading) return <LoadingState label="Opening course" />;
  if (error || !course) return <PageError message={error || 'Course not found.'} />;
  const courseLessonIds = new Set(course.lessons.map(lesson => lesson.id));
  const completed = new Set(progress.filter(item => item.completed_at && courseLessonIds.has(item.lesson_id)).map(item => item.lesson_id));
  const totalXp = progress.filter(item => courseLessonIds.has(item.lesson_id)).reduce((sum, item) => sum + item.xp_earned, 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/learn" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> All courses</Link>
      <div className="mt-7 rounded-3xl bg-slate-900 p-7 text-white sm:p-10">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">{course.level} · {course.language_code}</span>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">{course.title}</h1>
        <p className="mt-3 max-w-2xl leading-7 text-slate-300">{course.description}</p>
        <div className="mt-7 flex flex-wrap gap-5 text-sm text-slate-300">
          <span className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4" /> {course.lessons.length} {course.lessons.length === 1 ? 'lesson' : 'lessons'}</span>
          <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> {completed.size} completed</span>
          <span className="inline-flex items-center gap-2"><Trophy className="h-4 w-4" /> {totalXp} XP earned</span>
        </div>
      </div>
      <div className="mt-8 space-y-3">
        {course.lessons.map((lesson, index) => {
          const done = completed.has(lesson.id);
          return (
            <Link key={lesson.id} to={`/learn/${course.slug}/${lesson.slug}`} className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-amber-300 hover:shadow-sm sm:p-5">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{done ? <CheckCircle2 className="h-5 w-5" /> : <span className="font-black">{index + 1}</span>}</span>
              <span className="min-w-0 flex-1"><span className="block font-bold text-slate-900">{lesson.title}</span><span className="mt-1 block text-sm text-slate-500">{lesson.summary || 'Continue your learning journey.'}</span><span className="mt-2 flex items-center gap-3 text-xs text-slate-400"><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /> {lesson.estimated_minutes} min</span><span>{lesson.xp_reward} XP</span></span></span>
              <ChevronRight className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:translate-x-1 group-hover:text-amber-700" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function LessonPlayer({ courseSlug, lessonSlug }: { courseSlug: string; lessonSlug: string }) {
  const navigate = useNavigate();
  const [course, setCourse] = useState<LearningCourse | null>(null);
  const [lesson, setLesson] = useState<LearningLesson | null>(null);
  const [exercises, setExercises] = useState<LearningExercise[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<LearningAttemptResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const client = getSupabase();
      const { data: sessionData } = client ? await client.auth.getSession() : { data: { session: null } };
      const courseResult = await getPublishedCourse(courseSlug);
      if (courseResult.error || !courseResult.data) {
        if (active) { setError(courseResult.error?.message || 'Course not found.'); setLoading(false); }
        return;
      }
      const lessonResult = await getPublishedLesson(courseResult.data.id, lessonSlug);
      if (!active) return;
      setSignedIn(Boolean(sessionData.session?.user));
      if (lessonResult.error || !lessonResult.data) setError(lessonResult.error?.message || 'Lesson not found.');
      else {
        setCourse(courseResult.data);
        setLesson(lessonResult.data);
        setExercises(lessonResult.data.exercises);
      }
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [courseSlug, lessonSlug]);

  const submit = async () => {
    if (!lesson || exercises.length === 0) return;
    if (Object.keys(answers).length !== exercises.length) {
      setError('Answer every question before submitting.');
      return;
    }
    setError('');
    const submissionAnswers: Record<string, unknown> = { ...answers };
    try {
      for (const exercise of exercises) {
        if (exercise.exercise_type === 'matching') {
          const raw = submissionAnswers[exercise.id];
          if (typeof raw !== 'string') throw new Error('Enter matching pairs as valid JSON.');
          submissionAnswers[exercise.id] = JSON.parse(raw);
        }
      }
    } catch {
      setError('Matching answers must be valid JSON objects.');
      return;
    }
    setSubmitting(true);
    const response = await submitLearningAttempt(lesson.id, submissionAnswers);
    setSubmitting(false);
    if (response.error || !response.data) setError(response.error?.message || 'Your answers could not be submitted.');
    else setResult(response.data);
  };

  if (loading) return <LoadingState label="Loading lesson" />;
  if (error && !lesson) return <PageError message={error} />;
  if (!lesson || !course) return <PageError message="Lesson not found." />;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <Link to={`/learn/${course.slug}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> {course.title}</Link>
      <div className="mt-6 flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-wider text-amber-800"><span>Lesson · {lesson.estimated_minutes} min</span><span>{lesson.xp_reward} XP available</span></div>
      <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">{lesson.title}</h1>
      {lesson.summary && <p className="mt-3 leading-7 text-slate-600">{lesson.summary}</p>}
      <div className="mt-7 space-y-4">
        {lesson.content.map((block, index) => (
          <section key={index} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            {block.type === 'heading' && <h2 className="text-xl font-extrabold text-slate-900">{block.text}</h2>}
            {block.type === 'paragraph' && <p className="leading-7 text-slate-700">{block.text}</p>}
            {block.type === 'example' && <div><p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-800">{block.label || 'Example'}</p><p className="text-lg font-semibold text-slate-900">{block.text}</p></div>}
            {block.type === 'vocabulary' && <div><p className="text-xl font-black text-slate-900">{block.term}</p><p className="mt-1 text-slate-600">{block.translation}</p>{block.audio_url && <audio className="mt-3 w-full" controls preload="none" src={block.audio_url}>Audio playback is not supported.</audio>}</div>}
            {block.type === 'image' && <figure><img src={block.url} alt={block.alt} loading="lazy" className="max-h-80 w-full rounded-xl object-cover" /><figcaption className="mt-2 text-xs text-slate-500">{block.alt}</figcaption></figure>}
          </section>
        ))}
      </div>
      <div className="mt-10">
        <div className="mb-5"><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-800">Knowledge check</p><h2 className="mt-2 text-2xl font-black text-slate-900">Test what you learned</h2></div>
        {exercises.length === 0 ? <Notice>This lesson has no exercises yet. It cannot be completed until an editor adds and verifies its questions.</Notice> : exercises.map((exercise, index) => (
          <ExerciseCard key={exercise.id} exercise={exercise} index={index} value={answers[exercise.id]} disabled={Boolean(result)} onChange={value => setAnswers(current => ({ ...current, [exercise.id]: value }))} />
        ))}
        {error && <Notice>{error}</Notice>}
        {result ? (
          <div className={`mt-6 rounded-2xl border p-6 ${result.passed ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
            <div className="flex items-center gap-3"><Trophy className="h-6 w-6" /><h3 className="text-xl font-black">{result.passed ? 'Lesson completed' : 'Keep practising'}</h3></div>
            <p className="mt-2 text-sm">{result.correct_count} of {result.question_count} correct · Score {result.score}%</p>
            <p className="mt-1 text-sm font-semibold">+{result.xp_awarded} XP earned</p>
            <div className="mt-5 flex flex-wrap gap-3"><button onClick={() => navigate(`/learn/${course.slug}`)} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Back to course</button>{!result.passed && <button onClick={() => { setAnswers({}); setResult(null); }} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800">Try again</button>}</div>
          </div>
        ) : signedIn ? (
          <button disabled={submitting || exercises.length === 0} onClick={submit} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-800 px-6 py-3 text-sm font-bold text-white hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-50">{submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Submit answers</button>
        ) : (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="font-semibold text-amber-950">Ready to check your answers?</p>
            <p className="mt-1 text-sm text-amber-800">Sign in to submit this lesson, receive your score and save progress.</p>
            <Link to="/login" className="mt-4 inline-flex items-center rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-amber-900">Sign in to continue</Link>
          </div>
        )}
      </div>
    </div>
  );
}

function ExerciseCard({ exercise, index, value, disabled, onChange }: { exercise: LearningExercise; index: number; value: unknown; disabled: boolean; onChange: (value: unknown) => void; key?: string }) {
  const options = (Array.isArray(exercise.options) ? exercise.options : []) as Option[];
  return (
    <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Question {index + 1} · {exercise.points} point{exercise.points === 1 ? '' : 's'}</p>
      <h3 className="mt-2 font-bold leading-6 text-slate-900">{exercise.prompt}</h3>
      {(exercise.exercise_type === 'multiple_choice' || exercise.exercise_type === 'true_false') && (
        <div className="mt-4 grid gap-2">
          {options.map(option => <button type="button" key={option.id} disabled={disabled} onClick={() => onChange(option.id)} className={`rounded-xl border px-4 py-3 text-left text-sm transition ${value === option.id ? 'border-amber-600 bg-amber-50 text-amber-950' : 'border-slate-200 hover:border-slate-400'} disabled:opacity-70`}>{option.label}</button>)}
        </div>
      )}
      {exercise.exercise_type === 'translation' && <input disabled={disabled} value={typeof value === 'string' ? value : ''} onChange={event => onChange(event.target.value)} placeholder="Type your answer" className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-amber-700" />}
      {exercise.exercise_type === 'matching' && <textarea disabled={disabled} value={typeof value === 'string' ? value : ''} onChange={event => onChange(event.target.value)} placeholder="Enter matched pairs as JSON, for example {&quot;left&quot;:&quot;right&quot;}" rows={3} className="mt-4 w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm outline-none focus:border-amber-700" />}
      {disabled && <p className="mt-3 text-sm text-slate-600">{exercise.explanation}</p>}
    </section>
  );
}

function LoadingState({ label }: { label: string }) {
  return <div className="flex min-h-[45vh] flex-col items-center justify-center text-slate-500"><Loader2 className="h-8 w-8 animate-spin text-amber-700" /><p className="mt-3 text-sm">{label}…</p></div>;
}
function Notice({ children }: { children: ReactNode }) {
  return <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{children}</div>;
}
function PageError({ message }: { message: string }) {
  return <div className="mx-auto max-w-2xl px-4 py-20 text-center"><LockKeyhole className="mx-auto h-9 w-9 text-slate-400" /><h2 className="mt-4 text-xl font-bold text-slate-900">Learning content unavailable</h2><p className="mt-2 text-sm text-slate-500">{message}</p><Link to="/learn" className="mt-5 inline-block font-semibold text-amber-800">Return to courses</Link></div>;
}

export default function Learn() {
  const { courseSlug, lessonSlug } = useParams();
  if (courseSlug && lessonSlug) return <LessonPlayer courseSlug={courseSlug} lessonSlug={lessonSlug} />;
  if (courseSlug) return <CourseDetail slug={courseSlug} />;
  return <CourseCatalog />;
}
