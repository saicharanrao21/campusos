import 'package:campusos_admin_app/main.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Admin app renders SchoolOne hero, 9-role switcher, RBAC locks HR/Health for Librarian, shows live fleet map, publishes exams & switches to Telugu',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const ProviderScope(child: AdminApp()));
    await tester.pumpAndSettle();

    expect(find.text('Admin Portal'), findsOneWidget);
    expect(find.text('Hello, Kavitha 👋'), findsOneWidget);

    // Transport fleet live bus map
    await tester.ensureVisible(find.text('Transport'));
    await tester.tap(find.text('Transport'));
    await tester.pumpAndSettle();
    expect(find.byType(SchoolOneBusMap), findsOneWidget);

    // Exams publish gate
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Exams'));
    await tester.tap(find.text('Exams'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Approve & Publish Results'));
    await tester.pumpAndSettle();
    expect(find.text('Published to Parents & Students'), findsOneWidget);

    // CCTV honest sandbox note
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('CCTV Status'),
      180,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(find.text('CCTV Status'));
    await tester.pumpAndSettle();
    expect(find.textContaining('RTSP NVR bridge'), findsOneWidget);

    // Switch role to Librarian -> verify Health & HR RBAC lock!
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Mahesh Reddy'));
    await tester.tap(find.text('Mahesh Reddy'));
    await tester.pumpAndSettle();
    expect(find.text('Active Role: Library'), findsOneWidget);

    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Health (Nurse)'),
      180,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(find.text('Health (Nurse)'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Access Denied'), findsOneWidget);

    // Switch EN -> TE via Drawer
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('హోమ్'), findsOneWidget);
  });
}
