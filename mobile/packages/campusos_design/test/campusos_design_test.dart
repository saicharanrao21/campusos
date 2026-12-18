import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Primary button meets >= 48dp accessible touch target and KPI card exposes Semantics', (tester) async {
    final handle = tester.ensureSemantics();
    await tester.pumpWidget(
      MaterialApp(
        theme: CampusOsTheme.light(),
        home: Scaffold(
          body: Column(
            children: [
              FilledButton(onPressed: () {}, child: const Text('Mark Present')),
              const CampusOsKpiCard(
                title: 'Attendance Rate',
                value: '96%',
                semanticsLabel: 'Attendance Rate 96 percent',
              ),
              const CampusOsOfflineIndicator(
                state: OfflineQueueVisualState.queued,
                queuedCount: 3,
              ),
            ],
          ),
        ),
      ),
    );

    final size = tester.getSize(find.byType(FilledButton));
    expect(size.height, greaterThanOrEqualTo(48));
    expect(find.text('Queued offline (3)'), findsOneWidget);
    expect(find.bySemanticsLabel('Attendance Rate 96 percent'), findsOneWidget);
    handle.dispose();
  });
}
