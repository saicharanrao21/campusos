import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_driver_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Driver app renders SchoolOne hero, live route map, safety check lock, guardian boarding, SOS dispatch & Telugu localization',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final handle = tester.ensureSemantics();
    try {
      await tester.pumpWidget(const ProviderScope(child: DriverApp()));
      await tester.pumpAndSettle();

      expect(find.text('Driver Portal'), findsOneWidget);
      expect(find.text('Hello, Suresh 👋'), findsOneWidget);

      // Open morning trip
      await tester.ensureVisible(find.text('Open morning trip'));
      await tester.tap(find.text('Open morning trip'));
      await tester.pumpAndSettle();
      expect(find.byType(SchoolOneBusMap), findsOneWidget);

      // Start button locked before safety check
      final startBefore = tester.widget<FilledButton>(
        find.widgetWithText(FilledButton, 'Start Morning Trip'),
      );
      expect(startBefore.onPressed, isNull);

      await tester.ensureVisible(find.text('Pre-trip safety check completed'));
      await tester.tap(find.text('Pre-trip safety check completed'));
      await tester.pumpAndSettle();

      await tester.ensureVisible(find.text('Start Morning Trip'));
      await tester.tap(find.text('Start Morning Trip'));
      await tester.pumpAndSettle();
      expect(find.text('Trip In Progress · Route 4'), findsOneWidget);

      // Move to next stop updates map & stop reached status
      await tester.drag(find.byType(Scrollable).last, const Offset(0, 400));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Move to next stop'));
      await tester.tap(find.text('Move to next stop'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('GPS (0)'));
      await tester.pumpAndSettle();
      expect(find.text('GPS (1)'), findsOneWidget);

      // Board rider via guardian PIN
      await tester.ensureVisible(find.text('Board').first);
      await tester.tap(find.text('Board').first);
      await tester.pumpAndSettle();
      expect(find.text('Boarded'), findsAtLeastNWidgets(1));

      // Trigger Emergency SOS
      await tester.ensureVisible(find.text('Trigger SOS Alert'));
      await tester.tap(find.text('Trigger SOS Alert'));
      await tester.pumpAndSettle();
      expect(find.text('SOS Alert Armed (Tap to Clear)'), findsOneWidget);
      expect(find.bySemanticsLabel('Trigger SOS Emergency Alert'), findsOneWidget);

      // Switch EN -> TE via Drawer
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('EN'));
      await tester.pumpAndSettle();
      expect(find.text('ట్రిప్'), findsOneWidget);
    } finally {
      handle.dispose();
    }
  });
}
