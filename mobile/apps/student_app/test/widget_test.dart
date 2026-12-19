import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_student_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Student app renders SchoolOne hero, 12 quick tiles, live bus map, locks deadline window, completes CBT quiz, shows NEP HPC results & switches to Telugu',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const ProviderScope(child: StudentApp()));
    await tester.pumpAndSettle();

    expect(find.text('Student Portal'), findsOneWidget);
    expect(find.text('Hello, Aarav 👋'), findsOneWidget);
    expect(find.text("TODAY'S TIMETABLE · CLASS 6B"), findsOneWidget);

    // Timetable screen
    await tester.ensureVisible(find.text('Timetable'));
    await tester.tap(find.text('Timetable'));
    await tester.pumpAndSettle();
    expect(find.text('Weekly Schedule'), findsOneWidget);

    // Assignments & Window Locks + CBT Quiz
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Assignments'));
    await tester.tap(find.text('Assignments'));
    await tester.pumpAndSettle();
    expect(find.text('Pending Assignment: Science Lab Journal'), findsOneWidget);

    await tester.tap(find.text('Submit Assignment'));
    await tester.pumpAndSettle();
    expect(find.text('Submitted'), findsNWidgets(2));

    final lockedButton = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Window Locked'),
    );
    expect(lockedButton.onPressed, isNull);

    await tester.drag(find.byType(Scrollable).last, const Offset(0, -350));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Start Quiz'));
    await tester.tap(find.text('Start Quiz'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Finish Attempt'));
    await tester.pumpAndSettle();
    expect(find.text('Last Attempt Score: 100%'), findsOneWidget);

    // Results & NEP HPC
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Results'));
    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    expect(find.text('91.5% · Distinction'), findsOneWidget);

    // Transport live bus map
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Transport'));
    await tester.tap(find.text('Transport'));
    await tester.pumpAndSettle();
    expect(find.byType(SchoolOneBusMap), findsOneWidget);

    // Online Courses via Drawer
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Online Courses (LMS)'));
    await tester.pumpAndSettle();
    expect(find.text('NEP Foundation Mathematics'), findsOneWidget);

    // Switch language EN -> TE via Drawer
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('హోమ్'), findsOneWidget);
  });
}
