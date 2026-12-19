import 'package:flutter/material.dart' show Scrollable;
import 'package:flutter_test/flutter_test.dart';
import 'package:bakenye/main.dart';

void main() {
  testWidgets('Bakenye opens with primary navigation',
      (WidgetTester tester) async {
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
