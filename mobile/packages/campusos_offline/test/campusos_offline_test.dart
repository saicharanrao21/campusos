import 'dart:io';

import 'package:campusos_offline/campusos_offline.dart';
import 'package:test/test.dart';

class _FakeSecureKv implements EncryptedKeyValueBackend {
  final Map<String, String> data = {};

  @override
  Future<void> delete(String key) async => data.remove(key);

  @override
  Future<String?> read(String key) async => data[key];

  @override
  Future<void> write(String key, String value) async => data[key] = value;
}

void main() {
  test('EncryptedKeyValueQueueStore prunes expired synced items and wipes on logout', () async {
    final kv = _FakeSecureKv();
    final store = EncryptedKeyValueQueueStore(kv, maxItemAge: const Duration(days: 30));
    final engine = OfflineSyncEngine(store);

    await engine.enqueueBatch([
      OfflineQueueItem(
        clientOperationId: 'old-synced',
        entityType: 'attendance_record',
        tenantScopeId: 'campus-1',
        payload: {'studentId': 's1'},
        createdAtUtc: DateTime.now().toUtc().subtract(const Duration(days: 10)),
        status: OfflineItemStatus.synced,
      ),
      OfflineQueueItem(
        clientOperationId: 'old-pending',
        entityType: 'attendance_record',
        tenantScopeId: 'campus-1',
        payload: {'studentId': 's2'},
        createdAtUtc: DateTime.now().toUtc().subtract(const Duration(days: 10)),
        status: OfflineItemStatus.queued,
      ),
    ]);

    final removed = await engine.purgeExpiredSynced(maxAge: const Duration(days: 7));
    expect(removed, 1);
    final pending = await engine.pendingOrConflict();
    expect(pending.map((i) => i.clientOperationId).toList(), ['old-pending']);

    await engine.wipeOnLogoutOrRevocation();
    expect(await engine.pendingOrConflict(), isEmpty);
    expect(kv.data, isEmpty);
  });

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
