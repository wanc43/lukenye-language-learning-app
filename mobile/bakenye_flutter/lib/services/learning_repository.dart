import 'package:supabase_flutter/supabase_flutter.dart';

class MobileLearningCourse {
  const MobileLearningCourse({
    required this.id,
    required this.slug,
    required this.title,
    required this.description,
    required this.level,
  });

  final String id;
  final String slug;
  final String title;
  final String description;
  final String level;

  factory MobileLearningCourse.fromMap(Map<String, dynamic> map) =>
      MobileLearningCourse(
        id: map['id'] as String,
        slug: map['slug'] as String,
        title: map['title'] as String,
        description: (map['description'] as String?) ?? '',
        level: (map['level'] as String?) ?? 'beginner',
      );
}

class MobileLearningLesson {
  const MobileLearningLesson({
    required this.id,
    required this.courseId,
    required this.slug,
    required this.title,
    required this.summary,
    required this.order,
    required this.content,
  });

  final String id;
  final String courseId;
  final String slug;
  final String title;
  final String summary;
  final int order;
  final List<Map<String, dynamic>> content;

  factory MobileLearningLesson.fromMap(Map<String, dynamic> map) =>
      MobileLearningLesson(
        id: map['id'] as String,
        courseId: map['course_id'] as String,
        slug: map['slug'] as String,
        title: map['title'] as String,
        summary: (map['summary'] as String?) ?? '',
        order: (map['lesson_order'] as num).toInt(),
        content: (map['content'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .toList(growable: false),
      );
}

class MobileLearningProgress {
  const MobileLearningProgress({
    required this.lessonId,
    required this.bestScore,
    required this.attemptsCount,
    required this.xpEarned,
    required this.completedAt,
  });

  final String lessonId;
  final int bestScore;
  final int attemptsCount;
  final int xpEarned;
  final DateTime? completedAt;

  factory MobileLearningProgress.fromMap(Map<String, dynamic> map) =>
      MobileLearningProgress(
        lessonId: map['lesson_id'] as String,
        bestScore: (map['best_score'] as num).toInt(),
        attemptsCount: (map['attempts_count'] as num).toInt(),
        xpEarned: (map['xp_earned'] as num).toInt(),
        completedAt: map['completed_at'] == null
            ? null
            : DateTime.parse(map['completed_at'] as String),
      );
}

class MobileLearningAttemptResult {
  const MobileLearningAttemptResult({
    required this.score,
    required this.correctCount,
    required this.questionCount,
    required this.passed,
    required this.xpAwarded,
  });

  final int score;
  final int correctCount;
  final int questionCount;
  final bool passed;
  final int xpAwarded;

  factory MobileLearningAttemptResult.fromMap(Map<String, dynamic> map) =>
      MobileLearningAttemptResult(
        score: (map['score'] as num).toInt(),
        correctCount: (map['correct_count'] as num).toInt(),
        questionCount: (map['question_count'] as num).toInt(),
        passed: map['passed'] as bool,
        xpAwarded: (map['xp_awarded'] as num).toInt(),
      );
}

/// Mobile adapter for the existing Bakenye learning-engine contract.
/// Answer keys are never selected by the client; scoring stays server-side.
class LearningRepository {
  LearningRepository(this._client);

  final SupabaseClient _client;

  Future<List<MobileLearningCourse>> getPublishedCourses() async {
    final rows = await _client
        .from('learning_courses')
        .select('id, slug, title, description, level')
        .eq('status', 'published')
        .order('sort_order')
        .order('title');
    return rows
        .map((row) => MobileLearningCourse.fromMap(row))
        .toList(growable: false);
  }

  Future<List<MobileLearningLesson>> getPublishedLessons(String courseId) async {
    final rows = await _client
        .from('learning_lessons')
        .select('id, course_id, slug, title, summary, lesson_order, content')
        .eq('course_id', courseId)
        .eq('status', 'published')
        .order('lesson_order');
    return rows
        .map((row) => MobileLearningLesson.fromMap(row))
        .toList(growable: false);
  }

  Future<List<MobileLearningProgress>> getMyProgress() async {
    if (_client.auth.currentUser == null) {
      throw StateError('Sign in is required to read synced learning progress.');
    }
    final rows = await _client
        .from('learning_progress')
        .select('lesson_id, best_score, attempts_count, xp_earned, completed_at')
        .order('updated_at', ascending: false);
    return rows
        .map((row) => MobileLearningProgress.fromMap(row))
        .toList(growable: false);
  }

  Future<MobileLearningAttemptResult> submitAttempt({
    required String lessonId,
    required Map<String, dynamic> answersByExerciseId,
  }) async {
    if (_client.auth.currentUser == null) {
      throw StateError('Sign in is required before submitting an attempt.');
    }
    final result = await _client.rpc('submit_learning_attempt', params: {
      'p_lesson_id': lessonId,
      'p_answers': answersByExerciseId,
    });
    return MobileLearningAttemptResult.fromMap(
      Map<String, dynamic>.from(result as Map),
    );
  }
}
