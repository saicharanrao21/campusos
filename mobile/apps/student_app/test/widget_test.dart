import 'package:campusos_student_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Student app shows timetable, submits open assignments, disables locked window, and renders NEP HPC results',
      (tester) async {
    await tester.pumpWidget(const ProviderScope(child: StudentApp()));

    expect(find.text('CampusOS · Student'), findsOneWidget);
    expect(find.text("Today's Timetable · Class 6B"), findsOneWidget);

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

    await tester.tap(find.byIcon(Icons.school_outlined));
    await tester.pumpAndSettle();
    expect(find.text('91.5% · Distinction'), findsOneWidget);
  });
}
