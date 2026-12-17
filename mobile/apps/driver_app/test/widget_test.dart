import 'package:campusos_driver_app/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Driver app gates trip start on safety pre-check', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: DriverApp()));
    expect(find.text('CampusOS · Driver'), findsOneWidget);
    await tester.tap(find.text('Pre-trip safety check completed'));
    await tester.pumpAndSettle();
    expect(find.text('Trigger SOS Alert'), findsOneWidget);
  });
}
