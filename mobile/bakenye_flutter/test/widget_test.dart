import 'package:flutter_test/flutter_test.dart';
import 'package:bakenye/main.dart';

void main() {
  testWidgets('Bakenye opens and shows primary navigation',
      (WidgetTester tester) async {
    await tester.pumpWidget(const BakenyeApp());

    expect(find.text('BAKENYE'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Learn'), findsOneWidget);
    expect(find.text('Heritage'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);
  });
}
