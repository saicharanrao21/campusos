import 'package:campusos_student_app/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Student app renders timetable and assignments summary', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: StudentApp()));
    expect(find.text('CampusOS · Student'), findsOneWidget);
    expect(find.text('Pending Assignment'), findsOneWidget);
  });
}
