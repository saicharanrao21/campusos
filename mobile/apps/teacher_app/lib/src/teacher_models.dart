import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/material.dart';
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
    required this.teacherName,
    required this.schoolName,
    required this.sectionName,
    required this.roster,
    required this.sections,
    required this.tasks,
    required this.events,
    required this.notifications,
    required this.chatLog,
    required this.tickets,
    required this.leaveRequests,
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
  final String teacherName;
  final String schoolName;
  final String sectionName;
  final List<TeacherStudentRow> roster;
  final List<TeacherClassSection> sections;
  final List<TeacherTaskItem> tasks;
  final List<SchoolOneEventItem> events;
  final List<SchoolOneNotificationItem> notifications;
  final List<({bool isMe, String text, String time})> chatLog;
  final List<SchoolOneTicketItem> tickets;
  final List<(String range, String type, String status)> leaveRequests;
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

  int get unreadCount => notifications.where((n) => n.unread).length;

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'tkb-1',
      category: 'Attendance',
      title: 'Offline 40-student roll-call & conflicts',
      body: 'Mark all present queues locally. When syncing, server-approved leaves raise an explicit conflict instead of silently overwriting.',
    ),
    SchoolOneKbArticle(
      id: 'tkb-2',
      category: 'Marks & Moderation',
      title: 'Submitting marks to the moderation gate',
      body: 'Once submitted, marks lock against edits until the exam coordinator reviews or returns the sheet.',
    ),
    SchoolOneKbArticle(
      id: 'tkb-3',
      category: 'Communication',
      title: 'DLT templates & quiet hours',
      body: 'Parent messages respect 9 PM–7 AM quiet hours and log delivery receipts.',
    ),
  ];

  TeacherPortalState copyWith({
    String? localeCode,
    List<TeacherStudentRow>? roster,
    List<TeacherTaskItem>? tasks,
    List<SchoolOneNotificationItem>? notifications,
    List<({bool isMe, String text, String time})>? chatLog,
    List<SchoolOneTicketItem>? tickets,
    List<(String range, String type, String status)>? leaveRequests,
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
      teacherName: teacherName,
      schoolName: schoolName,
      sectionName: sectionName,
      roster: roster ?? this.roster,
      sections: sections,
      tasks: tasks ?? this.tasks,
      events: events,
      notifications: notifications ?? this.notifications,
      chatLog: chatLog ?? this.chatLog,
      tickets: tickets ?? this.tickets,
      leaveRequests: leaveRequests ?? this.leaveRequests,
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
          : 'Student ${idx + 1} (6B)';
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
      teacherName: 'Vikram Deshmukh',
      schoolName: 'Sunrise Public School',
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
      events: const [
        SchoolOneEventItem(
          monthShort: 'DEC',
          dayNumber: '20',
          weekdayShort: 'Sun',
          title: 'Department Moderation Review',
          timeLabel: '11:00 AM',
          venue: 'Staff Room 2',
        ),
        SchoolOneEventItem(
          monthShort: 'DEC',
          dayNumber: '22',
          weekdayShort: 'Tue',
          title: 'Parent-Teacher Meeting',
          timeLabel: '09:30 AM',
          venue: 'Class 6B',
        ),
        SchoolOneEventItem(
          monthShort: 'DEC',
          dayNumber: '26',
          weekdayShort: 'Sat',
          title: 'Unit Test 2 Invigilation',
          timeLabel: '09:00 AM',
          venue: 'Hall A',
        ),
      ],
      notifications: const [
        SchoolOneNotificationItem(
          id: 'tn-1',
          title: 'Medical leave approved for Diya Sharma',
          body: 'Coordinator finalized leave on server before morning roll-call.',
          timeLabel: '10m ago',
          icon: Icons.event_busy_outlined,
          unread: true,
          targetScreen: 'attendance',
        ),
        SchoolOneNotificationItem(
          id: 'tn-2',
          title: 'Term 2 marks moderation due Friday',
          body: 'Submit Class 6B Mathematics sheet to lock scores for review.',
          timeLabel: '2h ago',
          icon: Icons.grading_outlined,
          unread: true,
          targetScreen: 'results',
        ),
        SchoolOneNotificationItem(
          id: 'tn-3',
          title: 'Substitution assigned: Class 7A (10:15 AM)',
          body: 'Covering for Mr. Verma · Linear Equations Drill.',
          timeLabel: '3h ago',
          icon: Icons.swap_horiz_outlined,
          unread: false,
          targetScreen: 'timetable',
        ),
      ],
      chatLog: const [
        (isMe: true, text: 'Namaste Rajesh ji, Aarav performed wonderfully in today’s Algebra lab.', time: '09:40 AM'),
        (isMe: false, text: 'Thank you sir! We will review the Ex 4.2 worksheet this evening.', time: '09:52 AM'),
      ],
      tickets: const [
        SchoolOneTicketItem(
          id: 'TKT-201',
          subject: 'Projector bulb dim in Room 204',
          category: 'Facilities',
          status: 'Open',
          slaLabel: '6h left',
        ),
      ],
      leaveRequests: const [
        ('28 Dec 2026', 'Casual Leave', 'Pending'),
        ('14 Nov 2026', 'Medical Leave', 'Approved'),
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

  void setLocale(String localeCode) => state = state.copyWith(localeCode: localeCode);

  void toggleOfflineMode(bool offline) => state = state.copyWith(offlineMode: offline);

  void markAllNotificationsRead() {
    state = state.copyWith(
      notifications: state.notifications.map((n) => n.copyWith(unread: false)).toList(growable: false),
    );
  }

  void markNotificationRead(String id) {
    state = state.copyWith(
      notifications: state.notifications
          .map((n) => n.id == id ? n.copyWith(unread: false) : n)
          .toList(growable: false),
    );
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

  String _activeSectionId = 'sec-6b';

  Future<void> syncOfflineQueue() async {
    state = state.copyWith(queueState: OfflineQueueVisualState.syncing);
    String? syncErr;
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
            sectionId: _activeSectionId,
            date: DateTime.now().toIso8601String().substring(0, 10),
            records: [item.payload],
          );
        } catch (e) {
          syncErr = 'Attendance sync deferred: $e';
          rethrow;
        }
      }
      return const SyncResult(SyncUploadOutcome.applied);
    });
    if (syncErr != null) {
      state = state.copyWith(errorMessage: syncErr);
    }
    await _refreshQueueCounts();
  }

  Future<void> resolveConflictKeepServer() async {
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

  void submitModerationGate() => state = state.copyWith(moderationSubmitted: true);

  void sendChat(String text) {
    if (text.trim().isEmpty) return;
    state = state.copyWith(
      chatLog: [...state.chatLog, (isMe: true, text: text.trim(), time: 'Just now')],
    );
  }

  void applyLeave(String range, String type) {
    state = state.copyWith(
      leaveRequests: [(range, type, state.offlineMode ? 'Queued' : 'Pending'), ...state.leaveRequests],
    );
  }

  void createTicket(String subject, String category) {
    state = state.copyWith(
      tickets: [
        SchoolOneTicketItem(
          id: 'TKT-${202 + state.tickets.length}',
          subject: subject,
          category: category,
          status: state.offlineMode ? 'Queued' : 'Open',
          slaLabel: '24h SLA',
        ),
        ...state.tickets,
      ],
    );
  }

  String aiAnswer(String q) {
    final s = q.toLowerCase();
    if (s.contains('att') || s.contains('present')) {
      return 'Class 6B roll-call: ${state.presentCount}/40 present, ${state.absentCount} absent, ${state.queuedCount} queued offline.';
    }
    if (s.contains('moderat') || s.contains('mark') || s.contains('result')) {
      return state.moderationSubmitted
          ? 'Term 2 Mathematics marks are locked & submitted to the moderation gate.'
          : 'Term 2 Mathematics marks sheet is still Draft Open. Submit under Results / Marks.';
    }
    if (s.contains('leave')) {
      return 'Casual Leave balance: 8 days. Latest request: ${state.leaveRequests.first.$1} (${state.leaveRequests.first.$3}).';
    }
    return 'Try asking about "attendance", "marks moderation", or "leave balance".';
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
      final academics = await _repository.fetchAcademicsOverview();
      final rawSections = (academics['sections'] as List<dynamic>?) ?? const [];
      if (rawSections.isNotEmpty) {
        final sId = (rawSections.first as Map<String, dynamic>)['id']?.toString();
        if (sId != null && sId.isNotEmpty) _activeSectionId = sId;
      }
      List<Map<String, dynamic>> liveTickets = const [];
      try {
        liveTickets = await _repository.fetchSupportTickets();
        await _repository.fetchCommunicationInbox();
        await _repository.fetchExamsOverview();
        await _repository.fetchLmsOverview();
        await _repository.fetchPtmAppointments();
        await _repository.fetchHrOverview();
      } catch (_) {}
      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email.trim(),
        tickets: liveTickets.isEmpty
            ? state.tickets
            : liveTickets
                .take(8)
                .map((t) => SchoolOneTicketItem(
                      id: t['ticketNumber']?.toString() ?? t['id']?.toString() ?? 'TKT',
                      subject: t['subject']?.toString() ?? 'Support Ticket',
                      category: t['workflowArea']?.toString() ?? 'general',
                      status: t['status']?.toString() ?? 'open',
                      slaLabel: t['severity']?.toString() ?? 'P3',
                    ))
                .toList(growable: false),
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Check credentials and retry.',
      );
    }
  }

  Future<void> signOut() async {
    await _repository.logout();
    await _syncEngine.wipeOnLogoutOrRevocation();
    state = state.copyWith(isLiveConnected: false, queuedCount: 0, clearError: true);
  }
}

final teacherControllerProvider = StateNotifierProvider.family<
    TeacherController, TeacherPortalState, OfflineSyncEngine?>(
  (ref, syncEngine) => TeacherController(syncEngine: syncEngine),
);
