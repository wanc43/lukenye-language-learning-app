import 'package:flutter/material.dart' show Scrollable;
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:bakenye/services/learning_repository.dart';
import 'package:bakenye/main.dart';

void main() {
  testWidgets('Bakenye opens with primary navigation',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const BakenyeApp());

    expect(find.text('BAKENYE'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Learn'), findsOneWidget);
    expect(find.text('Heritage'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);
  });

  testWidgets('guest can browse the course and open a lesson',
      (WidgetTester tester) async {
    await tester.pumpWidget(const BakenyeApp());

    await tester.tap(find.text('Learn'));
    await tester.pumpAndSettle();
    expect(find.text('Lukenye foundations'), findsOneWidget);

    await tester.tap(find.text('Lukenye foundations'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome to Bakenye'), findsOneWidget);

    await tester.tap(find.text('Welcome to Bakenye'));
    await tester.pumpAndSettle();
    expect(find.text('Quick check'), findsOneWidget);
    expect(find.textContaining('PRODUCT PREVIEW'), findsOneWidget);
  });

  testWidgets('lesson exercise provides immediate answer feedback',
      (WidgetTester tester) async {
    await tester.pumpWidget(const BakenyeApp());

    await tester.tap(find.text('Learn'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lukenye foundations'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Welcome to Bakenye'));
    await tester.pumpAndSettle();

    final correctOption = find.text('Knowledgeable speakers supply and review it');
    await tester.scrollUntilVisible(
      correctOption,
      250,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(correctOption);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Check answer'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Correct.'), findsOneWidget);
  });
}

  testWidgets('profile explains guest progress and account availability',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const BakenyeApp());

    await tester.tap(find.text('Profile'));
    await tester.pumpAndSettle();

    expect(find.text('Your account'), findsOneWidget);
    expect(find.textContaining('saved locally on this device'), findsOneWidget);
  });

  testWidgets('correct preview exercise saves lesson completion locally',
      (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(const BakenyeApp());

    await tester.tap(find.text('Learn'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lukenye foundations'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Welcome to Bakenye'));
    await tester.pumpAndSettle();

    final correctOption = find.text('Knowledgeable speakers supply and review it');
    await tester.scrollUntilVisible(
      correctOption,
      250,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(correctOption);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Check answer'));
    await tester.pumpAndSettle();

    expect(find.text('Lesson completed and saved on this device.'), findsOneWidget);
    final stored = await SharedPreferences.getInstance();
    expect(stored.getStringList('bakenye.completed_lessons'),
        contains('welcome-to-bakenye'));
  });

  test('learning repository models map the established database contract', () {
    final progress = MobileLearningProgress.fromMap({
      'lesson_id': 'lesson-1',
      'best_score': 80,
      'attempts_count': 2,
      'xp_earned': 10,
      'completed_at': '2026-12-19T09:00:00Z',
    });
    final result = MobileLearningAttemptResult.fromMap({
      'score': 80,
      'correct_count': 4,
      'question_count': 5,
      'passed': true,
      'xp_awarded': 10,
    });

    expect(progress.lessonId, 'lesson-1');
    expect(progress.bestScore, 80);
    expect(progress.attemptsCount, 2);
    expect(progress.xpEarned, 10);
    expect(progress.completedAt, isNotNull);
    expect(result.passed, isTrue);
    expect(result.xpAwarded, 10);
  });
