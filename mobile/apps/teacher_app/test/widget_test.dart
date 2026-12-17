import 'package:campusos_teacher_app/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Teacher app marks all students present and updates offline indicator', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: TeacherApp()));
    expect(find.text('Synced with server'), findsOneWidget);
    await tester.tap(find.text('Mark all present'));
    await tester.pumpAndSettle();
    expect(find.text('Queued offline (4)'), findsOneWidget);
  });
}
