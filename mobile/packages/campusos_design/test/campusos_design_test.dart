import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Primary button meets >= 48dp accessible touch target and badge renders', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: CampusOsTheme.light(),
        home: Scaffold(
          body: Column(
            children: [
              FilledButton(onPressed: () {}, child: const Text('Mark Present')),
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
  });
}
