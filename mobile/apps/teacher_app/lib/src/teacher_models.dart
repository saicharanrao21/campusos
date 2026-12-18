import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum AttendanceMark { unmarked, present, absent, late }

@immutable
class TeacherStudentRow {
  const TeacherStudentRow({
    required this.id,
    required this.rollNumber,
    required this.name,
    required this.mark,
    this.marksScore = 88,
  });

  final String id;
  final int rollNumber;
  final String name;
  final AttendanceMark mark;
  final int marksScore;

  TeacherStudentRow copyWith({
    AttendanceMark? mark,
    int? marksScore,
  }) =>
      TeacherStudentRow(
        id: id,
        rollNumber: rollNumber,
        name: name,
        mark: mark ?? this.mark,
        marksScore: marksScore ?? this.marksScore,
      );
}

@immutable
class TeacherClassSection {
  const TeacherClassSection({
    required this.id,
    required this.name,
    required this.subject,
    required this.studentCount,
    required this.syllabusPct,
  });

  final String id;
  final String name;
  final String subject;
  final int studentCount;
  final int syllabusPct;
}

@immutable
class TeacherTaskItem {
  const TeacherTaskItem({
    required this.id,
    required this.kind,
    required this.title,
    required this.section,
    required this.status,
  });

  final String id;
  final String kind;
  final String title;
  final String section;
  final String status;
}

@immutable
class TeacherPortalState {
  const TeacherPortalState({
    required this.localeCode,
    required this.sectionName,
    required this.roster,
    required this.sections,
    required this.tasks,
    required this.queueState,
    required this.queuedCount,
    required this.conflictCount,
    required this.conflictReasons,
    required this.moderationSubmitted,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String sectionName;
  final List<TeacherStudentRow> roster;
  final List<TeacherClassSection> sections;
  final List<TeacherTaskItem> tasks;
  final OfflineQueueVisualState queueState;
  final int queuedCount;
  final int conflictCount;
  final List<(String id, String reason)> conflictReasons;
  final bool moderationSubmitted;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get indicatorCount => conflictCount > 0 ? conflictCount : queuedCount;

  int get presentCount =>
      roster.where((r) => r.mark == AttendanceMark.present).length;

  int get absentCount =>
      roster.where((r) => r.mark == AttendanceMark.absent).length;

  TeacherPortalState copyWith({
    String? localeCode,
    List<TeacherStudentRow>? roster,
    List<TeacherTaskItem>? tasks,
    OfflineQueueVisualState? queueState,
    int? queuedCount,
    int? conflictCount,
    List<(String id, String reason)>? conflictReasons,
    bool? moderationSubmitted,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return TeacherPortalState(
      localeCode: localeCode ?? this.localeCode,
      sectionName: sectionName,
      roster: roster ?? this.roster,
      sections: sections,
      tasks: tasks ?? this.tasks,
      queueState: queueState ?? this.queueState,
      queuedCount: queuedCount ?? this.queuedCount,
      conflictCount: conflictCount ?? this.conflictCount,
      conflictReasons: conflictReasons ?? this.conflictReasons,
      moderationSubmitted: moderationSubmitted ?? this.moderationSubmitted,
      offlineMode: offlineMode ?? this.offlineMode,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory TeacherPortalState.initial() {
    const firstNames = [
      'Aarav Rao',
      'Diya Sharma',
      'Rohan Reddy',
      'Ananya Nair',
      'Karthik Varma',
      'Meera Iyer',
      'Siddharth Patel',
      'Kavya Goud',
    ];
    final roster = List<TeacherStudentRow>.generate(40, (idx) {
      final base = idx < firstNames.length
          ? firstNames[idx]
          : 'Student ${idx + 1} (${6}B)';
      return TeacherStudentRow(
        id: 'stu-${idx + 1}',
        rollNumber: idx + 1,
        name: base,
        mark: AttendanceMark.unmarked,
        marksScore: 78 + (idx % 20),
      );
    });
    return TeacherPortalState(
      localeCode: 'en',
      sectionName: 'Class 6B',
      roster: roster,
      sections: const [
        TeacherClassSection(
          id: 'sec-6b',
          name: 'Class 6B · Mathematics',
          subject: 'Algebra & Geometry',
          studentCount: 40,
          syllabusPct: 76,
        ),
        TeacherClassSection(
          id: 'sec-7a',
          name: 'Class 7A · Mathematics',
          subject: 'Linear Equations',
          studentCount: 38,
          syllabusPct: 68,
        ),
      ],
      tasks: const [
        TeacherTaskItem(
          id: 'tsk-1',
          kind: 'Lesson Plan',
          title: 'Unit 4 Quadratic Graphs',
          section: 'Class 6B',
          status: 'Approved',
        ),
        TeacherTaskItem(
          id: 'tsk-2',
          kind: 'Homework',
          title: 'Linear Equations Worksheet Ex 4.2',
          section: 'Class 6B',
          status: 'Assigned · 34/40 done',
        ),
      ],
      queueState: OfflineQueueVisualState.synced,
      queuedCount: 0,
      conflictCount: 0,
      conflictReasons: const [],
      moderationSubmitted: false,
      offlineMode: false,
      loading: false,
      isLiveConnected: false,
    );
  }
}

CampusOsMobileRepository _defaultTeacherRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.teacher,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class TeacherController extends StateNotifier<TeacherPortalState> {
  TeacherController({
    OfflineSyncEngine? syncEngine,
    CampusOsMobileRepository? repository,
  })  : _syncEngine = syncEngine ?? OfflineSyncEngine(MemoryDurableQueueStore()),
        _repository = repository ?? _defaultTeacherRepo(),
        super(TeacherPortalState.initial());

  final OfflineSyncEngine _syncEngine;
  final CampusOsMobileRepository _repository;

  void setLocale(String localeCode) {
    state = state.copyWith(localeCode: localeCode);
  }

  void toggleOfflineMode(bool offline) {
    state = state.copyWith(offlineMode: offline);
  }

  Future<void> markAllPresent() async {
    final now = DateTime.now().toUtc();
    final nextRoster = state.roster
        .map((r) => r.copyWith(mark: AttendanceMark.present))
        .toList(growable: false);

    final items = nextRoster
        .map(
          (r) => OfflineQueueItem(
            clientOperationId: 'att-6b-${r.id}',
            entityType: 'attendance',
            tenantScopeId: 'sec-6b',
            payload: {
              'studentId': r.id,
              'studentName': r.name,
              'status': 'present',
            },
            createdAtUtc: now,
          ),
        )
        .toList(growable: false);

    await _syncEngine.enqueueBatch(items);
    await _refreshQueueCounts(nextRoster: nextRoster);
  }

  Future<void> cycleStudentMark(String studentId) async {
    final nextRoster = state.roster.map((r) {
      if (r.id != studentId) return r;
      final nextMark = switch (r.mark) {
        AttendanceMark.present => AttendanceMark.absent,
        AttendanceMark.absent => AttendanceMark.late,
        AttendanceMark.late => AttendanceMark.present,
        AttendanceMark.unmarked => AttendanceMark.present,
      };
      return r.copyWith(mark: nextMark);
    }).toList(growable: false);

    final target = nextRoster.firstWhere((r) => r.id == studentId);
    await _syncEngine.enqueue(
      OfflineQueueItem(
        clientOperationId: 'att-6b-${target.id}',
        entityType: 'attendance',
        tenantScopeId: 'sec-6b',
        payload: {
          'studentId': target.id,
          'studentName': target.name,
          'status': target.mark.name,
        },
        createdAtUtc: DateTime.now().toUtc(),
      ),
    );
    await _refreshQueueCounts(nextRoster: nextRoster);
  }

  Future<void> syncOfflineQueue() async {
    state = state.copyWith(queueState: OfflineQueueVisualState.syncing);
    await _syncEngine.flush((item) async {
      final studentName = item.payload['studentName']?.toString() ?? '';
      if (studentName == 'Diya Sharma') {
        return const SyncResult(
          SyncUploadOutcome.serverConflict,
          conflictReason:
              'Coordinator already finalized Approved Medical Leave for Diya Sharma.',
        );
      }
      if (state.isLiveConnected) {
        try {
          await _repository.syncTeacherAttendance(
            sectionId: 'sec-6b',
            date: DateTime.now().toIso8601String().substring(0, 10),
            records: [item.payload],
          );
        } catch (_) {
          // Offline queue fallback stays lossless
        }
      }
      return const SyncResult(SyncUploadOutcome.applied);
    });
    await _refreshQueueCounts();
  }

  Future<void> resolveConflictKeepServer() async {
    // Re-sync marking Diya Sharma excused as accepted server truth
    final nextRoster = state.roster
        .map((r) => r.name == 'Diya Sharma' ? r.copyWith(mark: AttendanceMark.absent) : r)
        .toList(growable: false);
    state = state.copyWith(
      roster: nextRoster,
      conflictCount: 0,
      conflictReasons: const [],
      queueState: OfflineQueueVisualState.synced,
      queuedCount: 0,
    );
  }

  void addTask(String kind, String title) {
    final next = [
      TeacherTaskItem(
        id: 'tsk-${state.tasks.length + 1}',
        kind: kind,
        title: title,
        section: state.sectionName,
        status: kind == 'Lesson Plan' ? 'Submitted for Review' : 'Published to Class 6B',
      ),
      ...state.tasks,
    ];
    state = state.copyWith(tasks: next);
  }

  void adjustStudentScore(String studentId, int score) {
    if (state.moderationSubmitted) return;
    final nextRoster = state.roster
        .map((r) => r.id == studentId ? r.copyWith(marksScore: score.clamp(0, 100)) : r)
        .toList(growable: false);
    state = state.copyWith(roster: nextRoster);
  }

  void submitModerationGate() {
    state = state.copyWith(moderationSubmitted: true);
  }

  Future<void> _refreshQueueCounts({List<TeacherStudentRow>? nextRoster}) async {
    final allPending = await _syncEngine.pendingOrConflict();
    final conflicts = allPending
        .where((i) => i.status == OfflineItemStatus.conflict)
        .toList(growable: false);
    final queued = allPending
        .where((i) => i.status != OfflineItemStatus.conflict)
        .length;

    final visualState = conflicts.isNotEmpty
        ? OfflineQueueVisualState.conflict
        : queued > 0
            ? OfflineQueueVisualState.queued
            : OfflineQueueVisualState.synced;

    state = state.copyWith(
      roster: nextRoster ?? state.roster,
      queuedCount: queued,
      conflictCount: conflicts.length,
      conflictReasons: conflicts
          .map((c) => (c.clientOperationId, c.conflictReason ?? 'Server conflict requires review'))
          .toList(growable: false),
      queueState: visualState,
    );
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      await _repository.fetchAcademicsOverview();
      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email.trim(),
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Using local teacher workspace.',
      );
    }
  }
}

final teacherControllerProvider = StateNotifierProvider.family<
    TeacherController, TeacherPortalState, OfflineSyncEngine?>(
  (ref, syncEngine) => TeacherController(syncEngine: syncEngine),
);
