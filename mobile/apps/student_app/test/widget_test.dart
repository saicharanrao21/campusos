import 'package:campusos_student_app/main.dart';
import 'package:campusos_student_app/src/student_screens.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Student app shows timetable, classes, submits open assignments, disables locked window, completes CBT quiz, and renders NEP HPC results',
      (tester) async {
    await tester.pumpWidget(const ProviderScope(child: StudentApp()));
    await tester.pumpAndSettle();

    expect(find.text('CampusOS · Student'), findsOneWidget);
    expect(find.text("Today's Timetable · Class 6B"), findsOneWidget);

    await tester.tap(find.byIcon(Icons.class_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Weekly Schedule'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.assignment_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Pending Assignment: Science Lab Journal'), findsOneWidget);

    await tester.tap(find.text('Submit Assignment'));
    await tester.pumpAndSettle();
    expect(find.text('Submitted'), findsNWidgets(2));

    // Locked assessment remains blocked from submission
    final lockedButton = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Window Locked'),
    );
    expect(lockedButton.onPressed, isNull);

    // Complete CBT Quiz pre-flight and attempt
    final tasksScrollable = find.descendant(
      of: find.byType(StudentTasksTab),
      matching: find.byType(Scrollable),
    );
    await tester.drag(tasksScrollable, const Offset(0, -350));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Start Quiz'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Finish Attempt'));
    await tester.pumpAndSettle();
    expect(find.text('Last Attempt Score: 100%'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.school_outlined));
    await tester.pumpAndSettle();
    expect(find.text('91.5% · Distinction'), findsOneWidget);

    // Localization verification on Profile tab
    await tester.tap(find.byIcon(Icons.person_outline));
    await tester.pumpAndSettle();
    final profileScrollable = find.descendant(
      of: find.byType(StudentProfileTab),
      matching: find.byType(Scrollable),
    );
    await tester.drag(profileScrollable, const Offset(0, -300));
    await tester.pumpAndSettle();
    await tester.tap(find.text('తెలుగు'));
    await tester.pumpAndSettle();
    expect(find.text('హోమ్'), findsOneWidget);
  });
}
