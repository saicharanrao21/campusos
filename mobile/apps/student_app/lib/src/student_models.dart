import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

@immutable
class StudentAssignment {
  const StudentAssignment({
    required this.id,
    required this.subject,
    required this.title,
    required this.dueLabel,
    required this.submitted,
    required this.windowLocked,
    this.submissionNote,
  });

  final String id;
  final String subject;
  final String title;
  final String dueLabel;
  final bool submitted;
  final bool windowLocked;
  final String? submissionNote;

  StudentAssignment copyWith({
    bool? submitted,
    String? submissionNote,
  }) =>
      StudentAssignment(
        id: id,
        subject: subject,
        title: title,
        dueLabel: dueLabel,
        submitted: submitted ?? this.submitted,
        windowLocked: windowLocked,
        submissionNote: submissionNote ?? this.submissionNote,
      );
}

@immutable
class StudentTimetableSlot {
  const StudentTimetableSlot({
    required this.day,
    required this.timeRange,
    required this.subject,
    required this.room,
    required this.teacher,
    this.isSubstitution = false,
  });

  final String day;
  final String timeRange;
  final String subject;
  final String room;
  final String teacher;
  final bool isSubstitution;
}

@immutable
class StudentQuizItem {
  const StudentQuizItem({
    required this.id,
    required this.subject,
    required this.title,
    required this.durationMinutes,
    required this.questionCount,
    required this.windowLocked,
    this.lastScorePct,
  });

  final String id;
  final String subject;
  final String title;
  final int durationMinutes;
  final int questionCount;
  final bool windowLocked;
  final int? lastScorePct;

  StudentQuizItem copyWith({int? lastScorePct}) => StudentQuizItem(
        id: id,
        subject: subject,
        title: title,
        durationMinutes: durationMinutes,
        questionCount: questionCount,
        windowLocked: windowLocked,
        lastScorePct: lastScorePct ?? this.lastScorePct,
      );
}

@immutable
class StudentPortalState {
  const StudentPortalState({
    required this.localeCode,
    required this.studentId,
    required this.studentName,
    required this.classSection,
    required this.admissionNo,
    required this.rollNo,
    required this.schoolName,
    required this.attendancePct,
    required this.canteenBalance,
    required this.busLabel,
    required this.busRoute,
    required this.busStopId,
    required this.busStop,
    required this.driverName,
    required this.busProgress,
    required this.timetable,
    required this.assignments,
    required this.quizzes,
    required this.courses,
    required this.liveClasses,
    required this.syllabus,
    required this.publishedResults,
    required this.hpcTags,
    required this.libraryLoans,
    required this.notices,
    required this.behaviourRemarks,
    required this.healthNotes,
    required this.events,
    required this.notifications,
    required this.attendanceDays,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String studentId;
  final String studentName;
  final String classSection;
  final String admissionNo;
  final int rollNo;
  final String schoolName;
  final double attendancePct;
  final int canteenBalance;
  final String busLabel;
  final String busRoute;
  final String busStopId;
  final String busStop;
  final String driverName;
  final double busProgress;
  final List<StudentTimetableSlot> timetable;
  final List<StudentAssignment> assignments;
  final List<StudentQuizItem> quizzes;
  final List<(String title, double progress, String meta)> courses;
  final List<(String subject, String topic, String time, String teacher, bool liveNow)> liveClasses;
  final List<(String subject, double pct, String unit)> syllabus;
  final List<(String subject, String marks, String grade, bool published)> publishedResults;
  final List<String> hpcTags;
  final List<(String bookTitle, String dueDate, String status)> libraryLoans;
  final List<(String category, String title, String body, String date)> notices;
  final List<(String kind, String text, String by)> behaviourRemarks;
  final List<(String label, String detail, String date)> healthNotes;
  final List<SchoolOneEventItem> events;
  final List<SchoolOneNotificationItem> notifications;
  final List<(String day, String status)> attendanceDays;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get pendingAssignmentsCount =>
      assignments.where((a) => !a.submitted && !a.windowLocked).length;

  int get unreadCount => notifications.where((n) => n.unread).length;

  static const routeStops = <SchoolOneBusStop>[
    SchoolOneBusStop(id: 's1', name: 'Central Park', dx: 0.14, dy: 0.72, time: '07:05'),
    SchoolOneBusStop(id: 's2', name: 'Rose Avenue', dx: 0.30, dy: 0.56, time: '07:15'),
    SchoolOneBusStop(id: 's3', name: 'City Mall', dx: 0.50, dy: 0.42, time: '07:28'),
    SchoolOneBusStop(id: 's4', name: 'Green Meadows', dx: 0.70, dy: 0.50, time: '07:40'),
    SchoolOneBusStop(id: 's5', name: 'Campus Gate', dx: 0.86, dy: 0.28, time: '07:55'),
  ];

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'skb-1',
      category: 'Assignments',
      title: 'Why is an assignment button locked?',
      body: 'Submission windows automatically lock at the deadline set by your teacher.',
    ),
    SchoolOneKbArticle(
      id: 'skb-2',
      category: 'Exams & CBT',
      title: 'Taking a timed CBT quiz safely',
      body: 'Complete the pre-flight check before starting. Your attempt saves locally when offline.',
    ),
    SchoolOneKbArticle(
      id: 'skb-3',
      category: 'Results',
      title: 'Understanding NEP 2020 Holistic Progress',
      body: 'Only moderation-approved report cards appear under Results with competency badges.',
    ),
    SchoolOneKbArticle(
      id: 'skb-4',
      category: 'Transport',
      title: 'Checking your live bus location',
      body: 'Open Transport to view stop markers, progress percentage, and pickup scans.',
    ),
  ];

  StudentPortalState copyWith({
    String? localeCode,
    List<StudentAssignment>? assignments,
    List<StudentQuizItem>? quizzes,
    List<(String, String, String, bool)>? publishedResults,
    List<SchoolOneNotificationItem>? notifications,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return StudentPortalState(
      localeCode: localeCode ?? this.localeCode,
      studentId: studentId,
      studentName: studentName,
      classSection: classSection,
      admissionNo: admissionNo,
      rollNo: rollNo,
      schoolName: schoolName,
      attendancePct: attendancePct,
      canteenBalance: canteenBalance,
      busLabel: busLabel,
      busRoute: busRoute,
      busStopId: busStopId,
      busStop: busStop,
      driverName: driverName,
      busProgress: busProgress,
      timetable: timetable,
      assignments: assignments ?? this.assignments,
      quizzes: quizzes ?? this.quizzes,
      courses: courses,
      liveClasses: liveClasses,
      syllabus: syllabus,
      publishedResults: publishedResults ?? this.publishedResults,
      hpcTags: hpcTags,
      libraryLoans: libraryLoans,
      notices: notices,
      behaviourRemarks: behaviourRemarks,
      healthNotes: healthNotes,
      events: events,
      notifications: notifications ?? this.notifications,
      attendanceDays: attendanceDays,
      offlineMode: offlineMode ?? this.offlineMode,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory StudentPortalState.initial() => const StudentPortalState(
        localeCode: 'en',
        studentId: 'stu-aarav',
        studentName: 'Aarav Rao',
        classSection: 'Class 6B',
        admissionNo: 'ADM-2026-0001',
        rollNo: 1,
        schoolName: 'Sunrise Public School',
        attendancePct: 96.4,
        canteenBalance: 420,
        busLabel: 'Bus 12',
        busRoute: 'North Route',
        busStopId: 's3',
        busStop: 'City Mall',
        driverName: 'Suresh Babu',
        busProgress: 0.42,
        offlineMode: false,
        loading: false,
        isLiveConnected: false,
        timetable: [
          StudentTimetableSlot(
            day: 'Today',
            timeRange: '08:30 – 09:15',
            subject: 'Mathematics',
            room: 'Room 204',
            teacher: 'Mrs. Kavitha Reddy',
          ),
          StudentTimetableSlot(
            day: 'Today',
            timeRange: '09:15 – 10:00',
            subject: 'Science Lab (Substitution)',
            room: 'Lab B',
            teacher: 'Mr. Srinivas Rao',
            isSubstitution: true,
          ),
          StudentTimetableSlot(
            day: 'Today',
            timeRange: '10:15 – 11:00',
            subject: 'English Literature',
            room: 'Room 204',
            teacher: 'Ms. Ananya Sharma',
          ),
          StudentTimetableSlot(
            day: 'Tue',
            timeRange: '08:30 – 09:15',
            subject: 'Telugu Poetry',
            room: 'Room 204',
            teacher: 'Mr. Venkat S',
          ),
        ],
        assignments: [
          StudentAssignment(
            id: 'asg-sci-1',
            subject: 'General Science',
            title: 'Pending Assignment: Science Lab Journal',
            dueLabel: 'Due Tomorrow · 05:00 PM',
            submitted: false,
            windowLocked: false,
          ),
          StudentAssignment(
            id: 'asg-math-1',
            subject: 'Mathematics',
            title: 'Algebra Linear Proofs Worksheet',
            dueLabel: 'Submitted on time',
            submitted: true,
            windowLocked: false,
            submissionNote: 'Uploaded 2 PDF pages',
          ),
          StudentAssignment(
            id: 'asg-hist-locked',
            subject: 'Social Science',
            title: 'Term 1 Civics Assessment Window',
            dueLabel: 'Closed yesterday',
            submitted: false,
            windowLocked: true,
          ),
        ],
        quizzes: [
          StudentQuizItem(
            id: 'qz-math-cp',
            subject: 'Mathematics',
            title: 'Weekly Algebra Checkpoint Quiz',
            durationMinutes: 15,
            questionCount: 5,
            windowLocked: false,
          ),
          StudentQuizItem(
            id: 'qz-sci-past',
            subject: 'Science',
            title: 'Unit 2 Optics Review Quiz',
            durationMinutes: 10,
            questionCount: 5,
            windowLocked: true,
            lastScorePct: 90,
          ),
        ],
        courses: [
          ('NEP Foundation Mathematics', 0.78, '14/18 lessons · Live session 4:00 PM'),
          ('Integrated Physics & Chemistry', 0.64, '9/14 lessons · Recorded unit ready'),
          ('Telugu & Bilingual Communication', 0.85, '17/20 lessons · Portfolio review Fri'),
        ],
        liveClasses: [
          ('Mathematics', 'Linear Equations Workshop', '04:00 PM Today', 'Mrs. Kavitha Reddy', true),
          ('General Science', 'Optics & Lenses Q&A', 'Tomorrow 11:00 AM', 'Mr. Srinivas Rao', false),
          ('Telugu', 'Padyam Recitation Clinic', 'Fri 03:30 PM', 'Mr. Venkat S', false),
        ],
        syllabus: [
          ('Mathematics', 0.82, 'Ch 7 Fractions & Decimals'),
          ('General Science', 0.71, 'Ch 6 Light & Shadows'),
          ('English Literature', 0.76, 'Unit 5 Poetry'),
          ('Telugu First Language', 0.88, 'Unit 6 Vemana Satakam'),
        ],
        publishedResults: [
          ('Mathematics (Term 1)', '94 / 100', 'A+', true),
          ('General Science (Term 1)', '91 / 100', 'A+', true),
          ('English & Literature', '89 / 100', 'A', true),
          ('Telugu First Language', '92 / 100', 'A+', true),
        ],
        hpcTags: [
          'Analytical Problem Solver',
          'Collaborative Science Inquiry',
          'Creative STEM Builder',
        ],
        libraryLoans: [
          ('Concepts of Physics Vol 1 (LIB-HCP-102)', 'Due 28 Dec 2026', 'Issued'),
          ('NCERT Olympiad Workbook Gr 6', 'Returned', 'Cleared'),
        ],
        notices: [
          ('Exam', 'Unit Test 2 Begins 26 Dec', 'Hall ticket download opens 22 Dec for cleared accounts.', 'Today'),
          ('Lab', 'Science Lab Substitution Period', 'Period 2 today shifts to Lab B with Mr. Srinivas Rao.', 'Today'),
          ('Sports', 'Annual Sports Day Trials', 'Track event registrations close Wednesday at 4 PM.', 'Yesterday'),
        ],
        behaviourRemarks: [
          ('Merit', 'Helped peers debug circuit boards in Robotics club.', 'Mr. Srinivas Rao'),
          ('Merit', 'Consistent punctuality and neat lab records.', 'Mrs. Kavitha Reddy'),
        ],
        healthNotes: [
          ('Blood Group', 'O+ · Annual checkup cleared', 'Aug 2026'),
          ('Vision Screening', '20/20 normal acuity', 'Oct 2026'),
        ],
        events: [
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '22',
            weekdayShort: 'Tue',
            title: 'Science Fair Project Demo',
            timeLabel: '10:00 AM',
            venue: 'Auditorium',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '26',
            weekdayShort: 'Sat',
            title: 'Unit Test 2 Begins',
            timeLabel: '09:00 AM',
            venue: 'Exam hall',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '29',
            weekdayShort: 'Tue',
            title: 'Annual Sports Day',
            timeLabel: '08:00 AM',
            venue: 'School playground',
          ),
        ],
        notifications: [
          SchoolOneNotificationItem(
            id: 'sn-1',
            title: 'Science Lab Journal due tomorrow',
            body: 'Upload before 05:00 PM to stay inside the submission window.',
            timeLabel: '15m ago',
            icon: Icons.assignment_outlined,
            unread: true,
            targetScreen: 'homework',
          ),
          SchoolOneNotificationItem(
            id: 'sn-2',
            title: 'Live Mathematics workshop at 4:00 PM',
            body: 'Join Linear Equations Workshop from Live Classes.',
            timeLabel: '1h ago',
            icon: Icons.videocam_outlined,
            unread: true,
            targetScreen: 'liveclasses',
          ),
          SchoolOneNotificationItem(
            id: 'sn-3',
            title: 'Term 1 results published',
            body: '91.5% Distinction · NEP 2020 Holistic Progress ready.',
            timeLabel: '2d ago',
            icon: Icons.workspace_premium_outlined,
            unread: false,
            targetScreen: 'results',
          ),
        ],
        attendanceDays: [
          ('10', 'P'),
          ('11', 'P'),
          ('12', 'P'),
          ('13', 'P'),
          ('14', 'A'),
          ('15', 'P'),
          ('16', 'P'),
          ('17', 'P'),
          ('18', 'P'),
          ('19', 'P'),
        ],
      );
}

CampusOsMobileRepository _defaultStudentRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.student,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class StudentController extends StateNotifier<StudentPortalState> {
  StudentController([CampusOsMobileRepository? repository])
      : _repository = repository ?? _defaultStudentRepo(),
        super(StudentPortalState.initial());

  final CampusOsMobileRepository _repository;

  void setLocale(String localeCode) {
    state = state.copyWith(localeCode: localeCode);
  }

  void toggleOfflineMode(bool offline) {
    state = state.copyWith(offlineMode: offline);
  }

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

  Future<void> submitAssignment(String assignmentId, {String note = 'Submitted via Student App'}) async {
    final target = state.assignments.firstWhere((a) => a.id == assignmentId);
    if (target.windowLocked || target.submitted) return;
    final updated = state.assignments
        .map(
          (a) => a.id == assignmentId
              ? a.copyWith(submitted: true, submissionNote: note)
              : a,
        )
        .toList(growable: false);
    state = state.copyWith(assignments: updated);
    if (state.isLiveConnected) {
      try {
        await _repository.submitAssignment(
          assignmentId: assignmentId,
          studentId: state.studentId,
          contentText: note,
        );
      } catch (_) {
        // Optimistic state kept intact cleanly
      }
    }
  }

  void recordQuizAttempt(String quizId, int scorePct) {
    final updated = state.quizzes
        .map((q) => q.id == quizId ? q.copyWith(lastScorePct: scorePct) : q)
        .toList(growable: false);
    state = state.copyWith(quizzes: updated);
  }

  String aiAnswer(String q) {
    final s = q.toLowerCase();
    if (s.contains('homework') || s.contains('assign') || s.contains('task')) {
      return 'You have ${state.pendingAssignmentsCount} open task: ${state.assignments.firstWhere((a) => !a.submitted && !a.windowLocked, orElse: () => state.assignments.first).title}.';
    }
    if (s.contains('result') || s.contains('mark') || s.contains('score')) {
      return 'Published Term 1 average: 91.5% · Distinction. Top score: ${state.publishedResults.first.$1} (${state.publishedResults.first.$2}).';
    }
    if (s.contains('bus') || s.contains('transport')) {
      return '${state.busLabel} (${state.busRoute}) · Stop ${state.busStop} · ${(state.busProgress * 100).round()}% progress.';
    }
    if (s.contains('att')) {
      return 'Your attendance is ${state.attendancePct.toStringAsFixed(1)}% (${state.classSection}).';
    }
    if (s.contains('live') || s.contains('class')) {
      return 'Next live class: ${state.liveClasses.first.$2} at ${state.liveClasses.first.$3}.';
    }
    return 'Try asking about "homework", "results", "bus status", "attendance", or "live classes".';
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      await refreshFromApi(email: email.trim());
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'API sign-in failed: $e. Continuing with local student workspace.',
      );
    }
  }

  Future<void> refreshFromApi({String? email}) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      final lms = await _repository.fetchLmsOverview();
      List<(String, String, String, bool)> liveResults = const [];
      List<SchoolOneNotificationItem> liveNotifs = const [];
      try {
        final exams = await _repository.fetchExamsOverview();
        final rawCards = (exams['reportCards'] as List<dynamic>?) ?? const [];
        liveResults = rawCards.take(8).map((raw) {
          final rc = raw as Map<String, dynamic>;
          return (
            rc['examName']?.toString() ?? 'Term Assessment',
            rc['overallGrade']?.toString() ?? 'Published',
            rc['status']?.toString() ?? 'verified',
            rc['published'] == true,
          );
        }).toList(growable: false);
      } catch (_) {}
      try {
        await _repository.fetchAcademicsOverview();
        await _repository.fetchTransportOverview();
        final comm = await _repository.fetchCommunicationInbox();
        final rawMsgs = (comm['messages'] as List<dynamic>?) ?? const [];
        liveNotifs = rawMsgs.take(10).map((raw) {
          final m = raw as Map<String, dynamic>;
          return SchoolOneNotificationItem(
            id: m['id']?.toString() ?? 'ntf-live',
            title: m['subject']?.toString() ?? 'Notice',
            body: m['renderedBody']?.toString() ?? '',
            timeLabel: 'Recent',
            icon: Icons.campaign_rounded,
            unread: m['readAt'] == null,
          );
        }).toList(growable: false);
        await _repository.fetchKnowledgeBase(locale: state.localeCode);
        await _repository.fetchSurveys();
      } catch (_) {}
      final rawAsg = (lms['assignments'] as List<dynamic>?) ?? const [];
      final mergedAssignments = rawAsg.isEmpty
          ? state.assignments
          : rawAsg.take(6).map((raw) {
              final a = raw as Map<String, dynamic>;
              return StudentAssignment(
                id: a['id']?.toString() ?? 'asg-live',
                subject: 'Coursework',
                title: a['title']?.toString() ?? 'LMS Assignment',
                dueLabel: a['dueAt']?.toString() ?? 'Scheduled',
                submitted: false,
                windowLocked: a['isWindowLocked'] == true,
              );
            }).toList(growable: false);

      state = state.copyWith(
        loading: false,
        isLiveConnected: true,
        connectedEmail: email ?? state.connectedEmail ?? 'student@campusos.local',
        assignments: mergedAssignments,
        publishedResults: liveResults.isEmpty ? state.publishedResults : liveResults,
        notifications: liveNotifs.isEmpty ? state.notifications : liveNotifs,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'Sync skipped: $e',
      );
    }
  }

  Future<void> signOut() async {
    await _repository.logout();
    state = state.copyWith(isLiveConnected: false, clearError: true);
  }
}

final studentControllerProvider =
    StateNotifierProvider<StudentController, StudentPortalState>(
  (ref) => StudentController(),
);
