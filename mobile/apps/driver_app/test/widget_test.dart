import 'package:campusos_driver_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Driver app gates trip start on safety pre-check, queues GPS & guardian boarding, and triggers SOS',
      (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(const ProviderScope(child: DriverApp()));

    expect(find.text('CampusOS · Driver'), findsOneWidget);

    // Trip start disabled before safety check
    final startBefore = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Start Morning Trip'),
    );
    expect(startBefore.onPressed, isNull);

    await tester.tap(find.text('Pre-trip safety check completed'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Start Morning Trip'));
    await tester.pumpAndSettle();
    expect(find.text('Trip In Progress · Route 4'), findsOneWidget);

    await tester.tap(find.text('Queue GPS Telemetry Ping (0)'));
    await tester.pumpAndSettle();
    expect(find.text('Queue GPS Telemetry Ping (1)'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.qr_code_scanner_outlined));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Verify').first);
    await tester.pumpAndSettle();
    expect(find.text('Boarded'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.checklist_rtl_outlined));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Trigger SOS Alert'));
    await tester.pumpAndSettle();
    expect(find.text('SOS Alert Armed (Tap to Clear)'), findsOneWidget);
    expect(find.bySemanticsLabel('Trigger SOS Emergency Alert'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.person_outline));
    await tester.pumpAndSettle();
    await tester.drag(find.byType(Scrollable), const Offset(0, -200));
    await tester.pumpAndSettle();
    await tester.tap(find.text('తెలుగు'));
    await tester.pumpAndSettle();
    expect(find.text('ట్రిప్'), findsOneWidget);
    handle.dispose();
  });
}
