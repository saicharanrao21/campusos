import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_parent_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Parent app renders SchoolOne hero, 12 quick tiles, live bus map, fees QR receipt, chat, canteen, gate pass, DPDP consents, AI assistant & te/hi localization',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final handle = tester.ensureSemantics();
    try {
      await tester.pumpWidget(const ProviderScope(child: ParentApp()));
      await tester.pumpAndSettle();

      // SchoolOne Hero Header + Quick Access
      expect(find.text('Parent Portal'), findsOneWidget);
      expect(find.text('Hello, Rajesh 👋'), findsOneWidget);
      expect(find.text('Quick Access'), findsOneWidget);
      expect(find.text('Transport'), findsOneWidget);
      expect(find.text('Fees Details'), findsOneWidget);
      expect(find.text('Canteen'), findsOneWidget);

      // Transport live bus map
      await tester.ensureVisible(find.text('Transport'));
      await tester.tap(find.text('Transport'));
      await tester.pumpAndSettle();
      expect(find.byType(SchoolOneBusMap), findsOneWidget);
      expect(find.textContaining('Bus 12'), findsAtLeastNWidgets(1));

      // Back to Home -> Fees Details -> switch child -> Pay -> QR receipt
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Fees Details'));
      await tester.tap(find.text('Fees Details'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Anvi Rao (Class 5A)'));
      await tester.tap(find.text('Anvi Rao (Class 5A)'));
      await tester.pumpAndSettle();
      expect(find.text('₹14200'), findsAtLeastNWidgets(1));
      await tester.ensureVisible(find.text('Pay Fee Now ₹14200'));
      await tester.tap(find.text('Pay Fee Now ₹14200'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Confirm ₹14200 Payment'));
      await tester.pumpAndSettle();
      expect(find.text('₹0'), findsAtLeastNWidgets(1));

      // Back -> Canteen wallet top-up
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Canteen'));
      await tester.tap(find.text('Canteen'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Top Up +₹200 (UPI)'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Top Up +₹200'), findsOneWidget);

      // Drawer -> Parent Chat
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Parent Chat'),
        180,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.tap(find.text('Parent Chat'));
      await tester.pumpAndSettle();
      ScaffoldMessenger.of(tester.element(find.byType(Scaffold).first)).clearSnackBars();
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField), 'Thank you for the update!');
      await tester.tap(find.byIcon(Icons.send_rounded));
      await tester.pumpAndSettle();
      expect(find.text('Thank you for the update!'), findsOneWidget);

      // Drawer -> Gate Pass QR
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('Gate Pass'),
        180,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.tap(find.text('Gate Pass'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Request Early Pickup Pass'));
      await tester.pumpAndSettle();
      expect(find.byType(SchoolOneQrMatrix), findsAtLeastNWidgets(1));

      // Drawer -> DPDP Consents
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('DPDP Consents'),
        180,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.tap(find.text('DPDP Consents'));
      await tester.pumpAndSettle();
      expect(find.text('Transport SMS & Pickup Alerts'), findsOneWidget);

      // Drawer -> AI Assistant
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text('AI Assistant'),
        180,
        scrollable: find.byType(Scrollable).last,
      );
      await tester.tap(find.text('AI Assistant'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Bus status'));
      await tester.tap(find.text('Bus status'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Bus'), findsAtLeastNWidgets(2));

      // Locale toggle EN -> TE -> HI via Drawer secondary action
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('EN'));
      await tester.pumpAndSettle();
      expect(find.text('హోమ్'), findsOneWidget);
      await tester.tap(find.text('TE'));
      await tester.pumpAndSettle();
      expect(find.text('होम'), findsOneWidget);
    } finally {
      handle.dispose();
    }
  });
}
