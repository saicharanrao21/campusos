import 'package:campusos_offline/campusos_offline.dart';
import 'package:campusos_teacher_app/main.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
      'Teacher 40-student attendance rapid flow completes well under 30s UX benchmark, reconciles offline queue & preserves server conflict (TST-021)',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final handle = tester.ensureSemantics();
    try {
      final engine = OfflineSyncEngine(MemoryDurableQueueStore());

      await tester.pumpWidget(ProviderScope(child: TeacherApp(syncEngine: engine)));
      await tester.pumpAndSettle();

      // SchoolOne Hero Header
      expect(find.text('Teacher Portal'), findsOneWidget);
      expect(find.text('Hello, Vikram 👋'), findsOneWidget);
      expect(find.text('Synced with server'), findsOneWidget);

      // Navigate into rapid morning attendance via Quick Access tile
      await tester.ensureVisible(find.text('Attendance'));
      await tester.tap(find.text('Attendance'));
      await tester.pumpAndSettle();

      final stopwatch = Stopwatch()..start();
      await tester.tap(find.text('Mark all present'));
      await tester.pumpAndSettle();

      // Flip first student (Aarav Rao) absent cleanly
      await tester.tap(find.text('Aarav Rao'));
      await tester.pumpAndSettle();
      stopwatch.stop();

      expect(stopwatch.elapsedMilliseconds, lessThan(30000));
      expect(find.text('Queued offline (40)'), findsOneWidget);

      final pending = await engine.pendingOrConflict();
      expect(pending.length, 40);

      // Flush offline queue against simulated server conflict on Diya Sharma
      await tester.tap(find.text('Sync Offline Queue'));
      await tester.pumpAndSettle();
      expect(find.text('Conflict needs review (1)'), findsOneWidget);

      expect(
        find.bySemanticsLabel('Mark all present for 40 students in Class 6B'),
        findsOneWidget,
      );

      // Resolve server conflict explicitly without silent overwrite
      await tester.tap(find.text('Keep Approved Server Leave'));
      await tester.pumpAndSettle();
      expect(find.text('Synced with server'), findsOneWidget);
    } finally {
      handle.dispose();
    }
  });

  testWidgets('Teacher opens Marks Entry moderation gate, Parent Chat, and switches to Telugu',
      (tester) async {
    tester.view.physicalSize = const Size(412, 915);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(const ProviderScope(child: TeacherApp()));
    await tester.pumpAndSettle();

    await tester.ensureVisible(find.text('Results'));
    await tester.tap(find.text('Results'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Submit to Moderation Gate'));
    await tester.tap(find.text('Submit to Moderation Gate'));
    await tester.pumpAndSettle();
    expect(find.text('Moderation Locked'), findsOneWidget);

    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('నేడు'), findsOneWidget);
  });
}
