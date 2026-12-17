import 'package:campusos_parent_app/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Parent app switches between linked children', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: ParentApp()));
    expect(find.text('Aarav Rao'), findsOneWidget);
    await tester.tap(find.text('Anvi (3A)'));
    await tester.pumpAndSettle();
    expect(find.text('Anvi Rao'), findsOneWidget);
  });
}
