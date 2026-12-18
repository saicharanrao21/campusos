import 'package:campusos_offline/campusos_offline.dart';
import 'package:campusos_teacher_app/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Teacher 40-student attendance rapid flow completes well under 30s UX benchmark, reconciles offline queue & preserves server conflict (TST-021)',
      (tester) async {
    final handle = tester.ensureSemantics();
    try {
      final engine = OfflineSyncEngine(MemoryDurableQueueStore());

      await tester.pumpWidget(ProviderScope(child: TeacherApp(syncEngine: engine)));
      expect(find.text('Synced with server'), findsOneWidget);

      final stopwatch = Stopwatch()..start();
      await tester.tap(find.text('Mark all present'));
      await tester.pumpAndSettle();

      // Flip first student (Aarav Rao) absent cleanly
      await tester.tap(find.text('Aarav Rao'));
      await tester.pumpAndSettle();
      stopwatch.stop();

      expect(stopwatch.elapsedMilliseconds, lessThan(30000));
      expect(find.text('Queued offline (40)'), findsOneWidget);

      // Verify all 40 queued deterministically
      final pending = await engine.pendingOrConflict();
      expect(pending.length, 40);

      // Flush offline queue against simulated server conflict on Diya Sharma (medical leave)
      await tester.tap(find.text('Sync Offline Queue'));
      await tester.pumpAndSettle();
      expect(find.text('Conflict needs review (1)'), findsOneWidget);

      expect(
        find.bySemanticsLabel('Mark all present for 40 students in Class 6B'),
        findsOneWidget,
      );
    } finally {
      handle.dispose();
    }
  });
}
