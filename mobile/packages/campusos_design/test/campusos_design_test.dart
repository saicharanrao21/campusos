import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Primary button meets >= 48dp accessible touch target, ThemeExtension tokens load, and KPI card exposes Semantics', (tester) async {
    final handle = tester.ensureSemantics();
    final theme = CampusOsTheme.light();
    expect(theme.extension<CampusOsSemanticColors>()?.brand950, CampusOsColors.brand950);

    await tester.pumpWidget(
      MaterialApp(
        theme: theme,
        home: Scaffold(
          body: SingleChildScrollView(
            child: Column(
              children: [
                const CampusOsHeroCard(
                  title: 'Good morning',
                  subtitle: 'CampusOS Unified Theme',
                ),
                FilledButton(onPressed: () {}, child: const Text('Mark Present')),
                const CampusOsKpiCard(
                  title: 'Attendance Rate',
                  value: '96%',
                  semanticsLabel: 'Attendance Rate 96 percent',
                  icon: Icons.fact_check_outlined,
                ),
                const CampusOsOfflineIndicator(
                  state: OfflineQueueVisualState.queued,
                  queuedCount: 3,
                ),
                const CampusOsEmptyState(
                  title: 'Nothing pending',
                  description: 'All items reviewed.',
                ),
              ],
            ),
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
