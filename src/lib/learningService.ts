import { getSupabase } from './supabaseClient';
import type {
  LearningCourse,
  LearningLesson,
  LearningExercise,
  LearningProgress,
  LearningAttemptResult
} from '../types/learning';

export interface LearningCourseWithLessons extends LearningCourse {
  lessons: LearningLesson[];
}

export interface LearningLessonWithExercises extends LearningLesson {
  exercises: LearningExercise[];
}

export interface LearningResult<T> {
  data: T | null;
  error: Error | null;
}

function unavailable<T>(): LearningResult<T> {
  return { data: null, error: new Error('Learning service is unavailable. Check the Supabase connection.') };
}

export async function getPublishedCourses(): Promise<LearningResult<LearningCourse[]>> {
  const client = getSupabase();
  if (!client) return unavailable<LearningCourse[]>();

  const { data, error } = await client
    .from('learning_courses')
    .select('*')
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('title', { ascending: true });

  return { data: data as LearningCourse[] | null, error };
}

export async function getPublishedCourse(slug: string): Promise<LearningResult<LearningCourseWithLessons>> {
  const client = getSupabase();
  if (!client) return unavailable<LearningCourseWithLessons>();

  const { data: course, error } = await client
    .from('learning_courses')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();

  if (error || !course) {
    return { data: null, error: error || new Error('Course not found.') };
  }

  const { data: lessons, error: lessonsError } = await client
    .from('learning_lessons')
    .select('*')
    .eq('course_id', course.id)
    .eq('status', 'published')
    .order('lesson_order', { ascending: true });

  if (lessonsError) return { data: null, error: lessonsError };

  return { data: { ...(course as LearningCourse), lessons: (lessons || []) as LearningLesson[] }, error: null };
}

export async function getPublishedLesson(
  courseId: string,
  lessonSlug: string
): Promise<LearningResult<LearningLessonWithExercises>> {
  const client = getSupabase();
  if (!client) return unavailable<LearningLessonWithExercises>();

  const { data: lesson, error } = await client
    .from('learning_lessons')
    .select('*')
    .eq('course_id', courseId)
    .eq('slug', lessonSlug)
    .eq('status', 'published')
    .maybeSingle();

  if (error || !lesson) {
    return { data: null, error: error || new Error('Lesson not found.') };
  }

  const { data: exercises, error: exercisesError } = await client
    .from('learning_exercises')
    .select('id, lesson_id, exercise_order, exercise_type, prompt, options, explanation, points')
    .eq('lesson_id', lesson.id)
    .order('exercise_order', { ascending: true });

  if (exercisesError) return { data: null, error: exercisesError };

  return {
    data: { ...(lesson as LearningLesson), exercises: (exercises || []) as LearningExercise[] },
    error: null
  };
}

export async function getMyLearningProgress(): Promise<LearningResult<LearningProgress[]>> {
  const client = getSupabase();
  if (!client) return unavailable<LearningProgress[]>();

  const { data, error } = await client
    .from('learning_progress')
    .select('*')
    .order('updated_at', { ascending: false });

  return { data: data as LearningProgress[] | null, error };
}

export async function submitLearningAttempt(
  lessonId: string,
  answers: Record<string, unknown>
): Promise<LearningResult<LearningAttemptResult>> {
  const client = getSupabase();
  if (!client) return unavailable<LearningAttemptResult>();

  const { data, error } = await client.rpc('submit_learning_attempt', {
    p_lesson_id: lessonId,
    p_answers: answers
  });

  return { data: data as LearningAttemptResult | null, error };
}
