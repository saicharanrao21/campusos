import 'dart:io';

import 'package:campusos_offline/campusos_offline.dart';
import 'package:test/test.dart';

void main() {
  test('survives restart, dedupes idempotent IDs, and preserves server conflicts', () async {
    final dir = await Directory.systemTemp.createTemp('campusos_offline_test_');
    final file = File('${dir.path}/queue.json');

    try {
      final engine1 = OfflineSyncEngine(FileDurableQueueStore(file));
      await engine1.enqueue(
        OfflineQueueItem(
          clientOperationId: 'op-att-1',
          entityType: 'attendance_record',
          tenantScopeId: 'campus-1',
          payload: {'studentId': 'stu-1', 'status': 'present'},
          createdAtUtc: DateTime.utc(2026, 12, 17, 9, 0),
        ),
      );
      // Duplicate enqueue ignored
      await engine1.enqueue(
        OfflineQueueItem(
          clientOperationId: 'op-att-1',
          entityType: 'attendance_record',
          tenantScopeId: 'campus-1',
          payload: {'studentId': 'stu-1', 'status': 'present'},
          createdAtUtc: DateTime.utc(2026, 12, 17, 9, 0),
        ),
      );
      await engine1.enqueue(
        OfflineQueueItem(
          clientOperationId: 'op-att-2',
          entityType: 'attendance_record',
          tenantScopeId: 'campus-1',
          payload: {'studentId': 'stu-2', 'status': 'absent'},
          createdAtUtc: DateTime.utc(2026, 12, 17, 9, 1),
        ),
      );

      // Simulate app restart with fresh engine reading same durable file
      final engine2 = OfflineSyncEngine(FileDurableQueueStore(file));
      final loaded = await engine2.pendingOrConflict();
      expect(loaded.length, 2);

      await engine2.flush((item) async {
        if (item.clientOperationId == 'op-att-1') {
          return const SyncResult(SyncUploadOutcome.applied);
        }
        return const SyncResult(
          SyncUploadOutcome.serverConflict,
          conflictReason: 'Principal approved medical leave correction',
        );
      });

      final remaining = await engine2.pendingOrConflict();
      expect(remaining.length, 1);
      expect(remaining.first.status, OfflineItemStatus.conflict);
      expect(remaining.first.conflictReason, contains('Principal approved'));
    } finally {
      await dir.delete(recursive: true);
    }
  });
}
