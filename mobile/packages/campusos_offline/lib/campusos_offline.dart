import 'dart:convert';
import 'dart:io';

enum OfflineItemStatus { queued, syncing, synced, conflict }

class OfflineQueueItem {
  const OfflineQueueItem({
    required this.clientOperationId,
    required this.entityType,
    required this.tenantScopeId,
    required this.payload,
    required this.createdAtUtc,
    this.status = OfflineItemStatus.queued,
    this.attempts = 0,
    this.conflictReason,
  });

  final String clientOperationId;
  final String entityType;
  final String tenantScopeId;
  final Map<String, Object?> payload;
  final DateTime createdAtUtc;
  final OfflineItemStatus status;
  final int attempts;
  final String? conflictReason;

  OfflineQueueItem copyWith({
    OfflineItemStatus? status,
    int? attempts,
    String? conflictReason,
  }) {
    return OfflineQueueItem(
      clientOperationId: clientOperationId,
      entityType: entityType,
      tenantScopeId: tenantScopeId,
      payload: payload,
      createdAtUtc: createdAtUtc,
      status: status ?? this.status,
      attempts: attempts ?? this.attempts,
      conflictReason: conflictReason ?? this.conflictReason,
    );
  }

  Map<String, Object?> toJson() => {
        'clientOperationId': clientOperationId,
        'entityType': entityType,
        'tenantScopeId': tenantScopeId,
        'payload': payload,
        'createdAtUtc': createdAtUtc.toIso8601String(),
        'status': status.name,
        'attempts': attempts,
        'conflictReason': conflictReason,
      };

  static OfflineQueueItem fromJson(Map<String, Object?> json) {
    return OfflineQueueItem(
      clientOperationId: json['clientOperationId']! as String,
      entityType: json['entityType']! as String,
      tenantScopeId: json['tenantScopeId']! as String,
      payload: (json['payload']! as Map).cast<String, Object?>(),
      createdAtUtc: DateTime.parse(json['createdAtUtc']! as String).toUtc(),
      status: OfflineItemStatus.values.byName(json['status']! as String),
      attempts: (json['attempts']! as num).toInt(),
      conflictReason: json['conflictReason'] as String?,
    );
  }
}

abstract interface class DurableQueueStore {
  Future<List<OfflineQueueItem>> loadAll();
  Future<void> saveAll(List<OfflineQueueItem> items);
}

class MemoryDurableQueueStore implements DurableQueueStore {
  List<OfflineQueueItem> _items = <OfflineQueueItem>[];

  @override
  Future<List<OfflineQueueItem>> loadAll() async => List<OfflineQueueItem>.of(_items);

  @override
  Future<void> saveAll(List<OfflineQueueItem> items) async {
    _items = List<OfflineQueueItem>.of(items);
  }
}

class FileDurableQueueStore implements DurableQueueStore {
  FileDurableQueueStore(this.file);

  final File file;

  @override
  Future<List<OfflineQueueItem>> loadAll() async {
    if (!await file.exists()) return [];
    final raw = await file.readAsString();
    if (raw.trim().isEmpty) return [];
    final list = (jsonDecode(raw) as List<dynamic>).cast<Map<String, Object?>>();
    return list.map(OfflineQueueItem.fromJson).toList();
  }

  @override
  Future<void> saveAll(List<OfflineQueueItem> items) async {
    await file.parent.create(recursive: true);
    final tmp = File('${file.path}.tmp');
    await tmp.writeAsString(jsonEncode(items.map((e) => e.toJson()).toList()), flush: true);
    if (await file.exists()) {
      await file.delete();
    }
    await tmp.rename(file.path);
  }
}

enum SyncUploadOutcome { applied, duplicateIgnored, serverConflict }

class SyncResult {
  const SyncResult(this.outcome, {this.conflictReason});
  final SyncUploadOutcome outcome;
  final String? conflictReason;
}

class OfflineSyncEngine {
  OfflineSyncEngine(this._store);

  final DurableQueueStore _store;

  Future<void> enqueue(OfflineQueueItem item) async {
    await enqueueBatch([item]);
  }

  Future<void> enqueueBatch(List<OfflineQueueItem> batch) async {
    final items = await _store.loadAll();
    var changed = false;
    for (final item in batch) {
      final exists = items.any((i) => i.clientOperationId == item.clientOperationId);
      if (!exists) {
        items.add(item);
        changed = true;
      }
    }
    if (changed) {
      await _store.saveAll(items);
    }
  }

  Future<List<OfflineQueueItem>> pendingOrConflict() async {
    final items = await _store.loadAll();
    return items.where((i) => i.status != OfflineItemStatus.synced).toList();
  }

  Future<void> flush(Future<SyncResult> Function(OfflineQueueItem item) uploader) async {
    final items = await _store.loadAll();
    final updated = <OfflineQueueItem>[];

    for (final item in items) {
      if (item.status == OfflineItemStatus.synced || item.status == OfflineItemStatus.conflict) {
        updated.add(item);
        continue;
      }

      try {
        final result = await uploader(item.copyWith(status: OfflineItemStatus.syncing));
        switch (result.outcome) {
          case SyncUploadOutcome.applied:
          case SyncUploadOutcome.duplicateIgnored:
            updated.add(item.copyWith(status: OfflineItemStatus.synced, attempts: item.attempts + 1));
          case SyncUploadOutcome.serverConflict:
            // Never silently overwrite prior server corrections
            updated.add(
              item.copyWith(
                status: OfflineItemStatus.conflict,
                attempts: item.attempts + 1,
                conflictReason: result.conflictReason ?? 'Server correction already applied',
              ),
            );
        }
      } catch (_) {
        updated.add(item.copyWith(status: OfflineItemStatus.queued, attempts: item.attempts + 1));
      }
    }

    await _store.saveAll(updated);
  }

  static Duration retryBackoff(int attempts) {
    final seconds = (1 << attempts.clamp(0, 6)) * 2;
    return Duration(seconds: seconds);
  }
}
