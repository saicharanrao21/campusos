import 'package:campusos_core/campusos_core.dart';
import 'package:flutter/foundation.dart';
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
    required this.attendancePct,
    required this.timetable,
    required this.assignments,
    required this.quizzes,
    required this.courses,
    required this.publishedResults,
    required this.hpcTags,
    required this.libraryLoans,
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
  final double attendancePct;
  final List<StudentTimetableSlot> timetable;
  final List<StudentAssignment> assignments;
  final List<StudentQuizItem> quizzes;
  final List<(String title, String progress, String liveTime)> courses;
  final List<(String subject, String marks, String grade, bool published)> publishedResults;
  final List<String> hpcTags;
  final List<(String bookTitle, String dueDate, String status)> libraryLoans;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get pendingAssignmentsCount =>
      assignments.where((a) => !a.submitted && !a.windowLocked).length;

  int get submittedAssignmentsCount =>
      assignments.where((a) => a.submitted).length;

  StudentPortalState copyWith({
    String? localeCode,
    List<StudentAssignment>? assignments,
    List<StudentQuizItem>? quizzes,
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
      attendancePct: attendancePct,
      timetable: timetable,
      assignments: assignments ?? this.assignments,
      quizzes: quizzes ?? this.quizzes,
      courses: courses,
      publishedResults: publishedResults,
      hpcTags: hpcTags,
      libraryLoans: libraryLoans,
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
        attendancePct: 96.4,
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
          ('NEP Foundation Mathematics', '78% complete', 'Live session 4:00 PM'),
          ('Integrated Physics & Chemistry', '64% complete', 'Recorded unit ready'),
          ('Telugu & Bilingual Communication', '85% complete', 'Portfolio review Fri'),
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
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'Sync skipped: $e',
      );
    }
  }
}

final studentControllerProvider =
    StateNotifierProvider<StudentController, StudentPortalState>(
  (ref) => StudentController(),
);
