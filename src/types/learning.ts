export type LearningLevel = 'beginner' | 'intermediate' | 'advanced';
export type LearningStatus = 'draft' | 'published' | 'archived';
export type LearningExerciseType = 'multiple_choice' | 'true_false' | 'translation' | 'matching';

export interface LearningCourse {
  id: string;
  slug: string;
  title: string;
  description: string;
  language_code: string;
  level: LearningLevel;
  status: LearningStatus;
  sort_order: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type LearningContentBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'example'; label?: string; text: string }
  | { type: 'vocabulary'; term: string; translation: string; audio_url?: string | null }
  | { type: 'image'; url: string; alt: string };

export interface LearningLesson {
  id: string;
  course_id: string;
  slug: string;
  title: string;
  summary: string;
  lesson_order: number;
  estimated_minutes: number;
  xp_reward: number;
  content: LearningContentBlock[];
  status: LearningStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LearningExerciseOption {
  id: string;
  label: string;
}

export interface LearningExercise {
  id: string;
  lesson_id: string;
  exercise_order: number;
  exercise_type: LearningExerciseType;
  prompt: string;
  options: LearningExerciseOption[];
  explanation: string;
  points: number;
}

export interface LearningProgress {
  user_id: string;
  lesson_id: string;
  best_score: number;
  attempts_count: number;
  xp_earned: number;
  completed_at: string | null;
  last_attempt_at: string | null;
  updated_at: string;
}

export interface LearningAttemptResult {
  attempt_id: string;
  score: number;
  correct_count: number;
  question_count: number;
  passed: boolean;
  xp_awarded: number;
}


export interface LearningCourseReport {
  course_id: string;
  course_title: string;
  learners_started: number | null;
  learners_completed_all: number | null;
  total_attempts: number | null;
  average_best_score: number | null;
  total_xp_awarded: number | null;
  privacy_suppressed: boolean;
}
