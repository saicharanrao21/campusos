import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

const adminDemoRoles = <SchoolOneDemoRole>[
  SchoolOneDemoRole(key: 'admin', name: 'Dr. Kavitha Rao', title: 'Principal & School Admin', roleLabel: 'Admin', group: 'Leadership'),
  SchoolOneDemoRole(key: 'hr', name: 'Anjali Menon', title: 'HR & Payroll Manager', roleLabel: 'HR', group: 'Finance & People'),
  SchoolOneDemoRole(key: 'accountant', name: 'Raghavendra S', title: 'Chief Accountant', roleLabel: 'Accounts', group: 'Finance & People'),
  SchoolOneDemoRole(key: 'receptionist', name: 'Swathi Kulkarni', title: 'Front Desk Officer', roleLabel: 'Front Desk', group: 'Campus Operations'),
  SchoolOneDemoRole(key: 'librarian', name: 'Mahesh Reddy', title: 'Senior Librarian', roleLabel: 'Library', group: 'Campus Operations'),
  SchoolOneDemoRole(key: 'nurse', name: 'Dr. Priya Nair', title: 'School Health Officer', roleLabel: 'Health', group: 'Student Care'),
  SchoolOneDemoRole(key: 'transport', name: 'Venkatesh P', title: 'Fleet Supervisor', roleLabel: 'Transport', group: 'Campus Operations'),
  SchoolOneDemoRole(key: 'warden', name: 'Narasimha Rao', title: 'Hostel Warden', roleLabel: 'Hostel', group: 'Student Care'),
  SchoolOneDemoRole(key: 'canteen', name: 'Lakshmi Devi', title: 'Canteen Manager', roleLabel: 'Canteen', group: 'Campus Operations'),
];

const adminAllQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'students', label: 'Students', subtitle: '360° directory', icon: Icons.groups_outlined, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'attendance', label: 'Attendance', subtitle: 'Campus roll-up', icon: Icons.fact_check_outlined, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'fees', label: 'Fees & Dues', subtitle: 'Collections', icon: Icons.account_balance_wallet_outlined, tone: SchoolOneTone.aqua),
  SchoolOneQuickTile(id: 'accounts', label: 'Accounts', subtitle: 'GST ledger', icon: Icons.receipt_long_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'exams', label: 'Exams', subtitle: 'Publish gate', icon: Icons.workspace_premium_outlined, tone: SchoolOneTone.yellow),
  SchoolOneQuickTile(id: 'transport', label: 'Transport', subtitle: 'Fleet & map', icon: Icons.directions_bus_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'hr', label: 'HR & Payroll', subtitle: 'Staff & payslip', icon: Icons.badge_outlined, tone: SchoolOneTone.purple),
  SchoolOneQuickTile(id: 'health', label: 'Health', subtitle: 'Nurse clinic', icon: Icons.medical_services_outlined, tone: SchoolOneTone.pink),
  SchoolOneQuickTile(id: 'library', label: 'Library', subtitle: 'Catalog & loans', icon: Icons.local_library_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'hostel', label: 'Hostel', subtitle: 'Rooms & roll', icon: Icons.hotel_outlined, tone: SchoolOneTone.lime),
  SchoolOneQuickTile(id: 'canteen', label: 'Canteen', subtitle: 'Menu & wallets', icon: Icons.coffee_outlined, tone: SchoolOneTone.orange),
  SchoolOneQuickTile(id: 'frontdesk', label: 'Front Desk', subtitle: 'Visitors & enquiry', icon: Icons.support_agent_outlined, tone: SchoolOneTone.lavender),
];

List<SchoolOneQuickTile> tilesForAdminRole(String roleKey) {
  final preferredIds = switch (roleKey) {
    'hr' => ['hr', 'attendance', 'frontdesk', 'students', 'accounts', 'fees'],
    'accountant' => ['fees', 'accounts', 'students', 'exams', 'hr', 'canteen'],
    'receptionist' => ['frontdesk', 'students', 'attendance', 'transport', 'fees', 'library'],
    'librarian' => ['library', 'students', 'attendance', 'frontdesk', 'exams', 'canteen'],
    'nurse' => ['health', 'students', 'attendance', 'hostel', 'transport', 'frontdesk'],
    'transport' => ['transport', 'students', 'attendance', 'frontdesk', 'health', 'hostel'],
    'warden' => ['hostel', 'students', 'attendance', 'health', 'canteen', 'transport'],
    'canteen' => ['canteen', 'students', 'accounts', 'fees', 'hostel', 'frontdesk'],
    _ => adminAllQuickTiles.map((t) => t.id).toList(),
  };
  return preferredIds
      .map((id) => adminAllQuickTiles.firstWhere((t) => t.id == id))
      .toList(growable: false);
}

@immutable
class AdminPortalState {
  const AdminPortalState({
    required this.localeCode,
    required this.schoolName,
    required this.signedIn,
    required this.activeRole,
    required this.totalStudents,
    required this.presentTodayPct,
    required this.feesCollectedLakhs,
    required this.staffPresentCount,
    required this.busCount,
    required this.examsPublished,
    required this.admissionsLeadCount,
    required this.visitorsToday,
    required this.auditEntries,
    required this.events,
    required this.notifications,
    required this.tickets,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String schoolName;
  final bool signedIn;
  final SchoolOneDemoRole activeRole;
  final int totalStudents;
  final double presentTodayPct;
  final double feesCollectedLakhs;
  final int staffPresentCount;
  final int busCount;
  final bool examsPublished;
  final int admissionsLeadCount;
  final int visitorsToday;
  final List<(String id, String actor, String action, String time)> auditEntries;
  final List<SchoolOneEventItem> events;
  final List<SchoolOneNotificationItem> notifications;
  final List<SchoolOneTicketItem> tickets;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get unreadCount => notifications.where((n) => n.unread).length;

  bool get canAccessHr => activeRole.key == 'admin' || activeRole.key == 'hr';
  bool get canAccessHealth => activeRole.key == 'admin' || activeRole.key == 'nurse';
  bool get canAccessFinance => activeRole.key == 'admin' || activeRole.key == 'accountant';

  static const routeStops = <SchoolOneBusStop>[
    SchoolOneBusStop(id: 'gp', name: 'Green Park', time: '07:05', dx: 0.14, dy: 0.78),
    SchoolOneBusStop(id: 'ra', name: 'Rose Avenue', time: '07:15', dx: 0.34, dy: 0.56),
    SchoolOneBusStop(id: 'cm', name: 'City Mall', time: '07:25', dx: 0.55, dy: 0.42),
    SchoolOneBusStop(id: 'lv', name: 'Lake View', time: '07:35', dx: 0.70, dy: 0.28),
    SchoolOneBusStop(id: 'sg', name: 'Campus Gate', time: '07:50', dx: 0.85, dy: 0.16),
  ];

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'akb-1',
      category: 'RBAC & Privacy',
      title: 'Role-gated Health & HR/Payroll modules',
      body: 'Clinical Health records open only for Nurse & Admin roles. Payroll runs open only for HR & Admin roles.',
    ),
    SchoolOneKbArticle(
      id: 'akb-2',
      category: 'Compliance',
      title: 'RTE, CBSE & DPDP audit readiness',
      body: 'Every sensitive action appends an immutable event under Audit & Undo before publishing reports.',
    ),
    SchoolOneKbArticle(
      id: 'akb-3',
      category: 'CCTV & Integrations',
      title: 'RTSP camera bridge status',
      body: 'Live RTSP NVR feeds show an honest sandbox placeholder until campus camera credentials are provisioned.',
    ),
  ];

  AdminPortalState copyWith({
    String? localeCode,
    bool? signedIn,
    SchoolOneDemoRole? activeRole,
    int? totalStudents,
    bool? examsPublished,
    int? admissionsLeadCount,
    int? visitorsToday,
    List<(String id, String actor, String action, String time)>? auditEntries,
    List<SchoolOneNotificationItem>? notifications,
    List<SchoolOneTicketItem>? tickets,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return AdminPortalState(
      localeCode: localeCode ?? this.localeCode,
      schoolName: schoolName,
      signedIn: signedIn ?? this.signedIn,
      activeRole: activeRole ?? this.activeRole,
      totalStudents: totalStudents ?? this.totalStudents,
      presentTodayPct: presentTodayPct,
      feesCollectedLakhs: feesCollectedLakhs,
      staffPresentCount: staffPresentCount,
      busCount: busCount,
      examsPublished: examsPublished ?? this.examsPublished,
      admissionsLeadCount: admissionsLeadCount ?? this.admissionsLeadCount,
      visitorsToday: visitorsToday ?? this.visitorsToday,
      auditEntries: auditEntries ?? this.auditEntries,
      events: events,
      notifications: notifications ?? this.notifications,
      tickets: tickets ?? this.tickets,
      offlineMode: offlineMode ?? this.offlineMode,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory AdminPortalState.initial() => AdminPortalState(
        localeCode: 'en',
        schoolName: 'Sunrise Public School',
        signedIn: true,
        activeRole: adminDemoRoles.first,
        totalStudents: 1248,
        presentTodayPct: 95.4,
        feesCollectedLakhs: 48.6,
        staffPresentCount: 84,
        busCount: 14,
        examsPublished: false,
        admissionsLeadCount: 37,
        visitorsToday: 12,
        offlineMode: false,
        loading: false,
        isLiveConnected: false,
        auditEntries: const [
          ('AUD-912', 'Dr. Kavitha Rao', 'Approved Term 2 Exam Datesheet', '09:14 AM'),
          ('AUD-911', 'Raghavendra S', 'Reconciled UPI Settlement Batch #41', '08:52 AM'),
          ('AUD-910', 'Anjali Menon', 'Verified Biometric Sync · 84 Staff', '08:20 AM'),
        ],
        events: const [
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '20',
            weekdayShort: 'Sun',
            title: 'Governing Body Budget Review',
            timeLabel: '10:30 AM',
            venue: 'Board Room',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '22',
            weekdayShort: 'Tue',
            title: 'Parent-Teacher Meeting',
            timeLabel: '09:30 AM',
            venue: 'All Blocks',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '29',
            weekdayShort: 'Tue',
            title: 'Annual Sports Day',
            timeLabel: '08:00 AM',
            venue: 'School Playground',
          ),
        ],
        notifications: const [
          SchoolOneNotificationItem(
            id: 'an-1',
            title: '3 fee waiver requests pending approval',
            body: 'Review sibling & merit scholarships under Fees & Dues.',
            timeLabel: '12m ago',
            icon: Icons.account_balance_wallet_outlined,
            unread: true,
            targetScreen: 'fees',
          ),
          SchoolOneNotificationItem(
            id: 'an-2',
            title: 'Term 2 Mathematics moderation sheet ready',
            body: 'Class 6B locked & awaiting Principal publish gate.',
            timeLabel: '1h ago',
            icon: Icons.workspace_premium_outlined,
            unread: true,
            targetScreen: 'exams',
          ),
          SchoolOneNotificationItem(
            id: 'an-3',
            title: 'Bus 12 running 4 min ahead of schedule',
            body: 'North Route passed Rose Avenue at 07:15.',
            timeLabel: '2h ago',
            icon: Icons.directions_bus_outlined,
            unread: false,
            targetScreen: 'transport',
          ),
        ],
        tickets: const [
          SchoolOneTicketItem(
            id: 'TKT-301',
            subject: 'Provision biometric gate reader #3 API key',
            category: 'IT & Biometric',
            status: 'Open',
            slaLabel: '5h left',
          ),
        ],
      );
}

CampusOsMobileRepository _defaultAdminRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.admin,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class AdminController extends StateNotifier<AdminPortalState> {
  AdminController([CampusOsMobileRepository? repository])
      : _repository = repository ?? _defaultAdminRepo(),
        super(AdminPortalState.initial());

  final CampusOsMobileRepository _repository;

  void selectRole(SchoolOneDemoRole role) => state = state.copyWith(activeRole: role, signedIn: true);

  void showRolePicker() => state = state.copyWith(signedIn: false);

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

  void publishExams() {
    state = state.copyWith(
      examsPublished: true,
      auditEntries: [
        ('AUD-${913 + state.auditEntries.length}', state.activeRole.name, 'Published Term 2 Report Cards', 'Just now'),
        ...state.auditEntries,
      ],
    );
  }

  void logVisitorEntry() {
    state = state.copyWith(
      visitorsToday: state.visitorsToday + 1,
      auditEntries: [
        ('AUD-${913 + state.auditEntries.length}', state.activeRole.name, 'Logged Visitor Gate Pass', 'Just now'),
        ...state.auditEntries,
      ],
    );
  }

  void undoLatestAudit() {
    if (state.auditEntries.length <= 1) return;
    state = state.copyWith(auditEntries: state.auditEntries.sublist(1));
  }

  void createTicket(String subject, String category) {
    state = state.copyWith(
      tickets: [
        SchoolOneTicketItem(
          id: 'TKT-${302 + state.tickets.length}',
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
    if (s.contains('student') || s.contains('att')) {
      return '${state.totalStudents} students enrolled · ${state.presentTodayPct}% present campus-wide today.';
    }
    if (s.contains('fee') || s.contains('due') || s.contains('account')) {
      return 'Term fee collection stands at ₹${state.feesCollectedLakhs}L with GST ledger reconciled.';
    }
    if (s.contains('bus') || s.contains('fleet') || s.contains('transport')) {
      return '${state.busCount} buses active across city routes. Bus 12 (North Route) on schedule.';
    }
    if (s.contains('exam') || s.contains('publish')) {
      return state.examsPublished ? 'Term 2 report cards are published.' : 'Term 2 report cards are awaiting publish approval.';
    }
    return 'Ask about "attendance", "fees", "fleet", or "exam publish status". (Role: ${state.activeRole.roleLabel})';
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      final students = await _repository.fetchStudentsOverview();
      await _repository.fetchSetupOverview();
      await _repository.fetchOperationsOverview();
      await _repository.fetchAnalyticsOverview();
      await _repository.fetchComplianceOverview();
      await _repository.fetchAuditEvents();
      await _repository.fetchSupportTickets();
      final total = (students['totalCount'] as num?)?.toInt() ?? state.totalStudents;
      state = state.copyWith(
        loading: false,
        signedIn: true,
        isLiveConnected: true,
        connectedEmail: email.trim(),
        totalStudents: total,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'Server unreachable ($e). Using local admin preview.',
      );
    }
  }
}

final adminControllerProvider =
    StateNotifierProvider<AdminController, AdminPortalState>(
  (ref) => AdminController(),
);
