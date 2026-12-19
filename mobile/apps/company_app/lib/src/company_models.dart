import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

const companyDemoRoles = <SchoolOneDemoRole>[
  SchoolOneDemoRole(key: 'superadmin', name: 'Sai Charan Rao', title: 'Platform Super Admin', roleLabel: 'Super Admin', group: 'Executive'),
  SchoolOneDemoRole(key: 'branch', name: 'Vikramaditya K', title: 'Regional Branch Lead', roleLabel: 'Branch', group: 'Operations'),
  SchoolOneDemoRole(key: 'sales', name: 'Neha Sharma', title: 'Enterprise Sales Lead', roleLabel: 'Sales', group: 'Growth'),
  SchoolOneDemoRole(key: 'support', name: 'Praveen Kumar', title: 'Tier-2 Support Engineer', roleLabel: 'Support', group: 'Operations'),
  SchoolOneDemoRole(key: 'platformfinance', name: 'Meenakshi Iyer', title: 'SaaS Billing Controller', roleLabel: 'Finance', group: 'Executive'),
];

const companyQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'profile', label: 'Profile', subtitle: 'Org identity', icon: Icons.person_outline, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'calendar', label: 'Events', subtitle: 'Release dates', icon: Icons.event_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'subscriptions', label: 'Subscriptions', subtitle: 'Plans & trials', icon: Icons.workspace_premium_outlined, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'integrations', label: 'Integrations', subtitle: 'Key status', icon: Icons.hub_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'billing', label: 'Platform Billing', subtitle: 'MRR & GST', icon: Icons.account_balance_outlined, tone: SchoolOneTone.aqua),
  SchoolOneQuickTile(id: 'tickets', label: 'Support Tickets', subtitle: 'SLA queue', icon: Icons.confirmation_number_outlined, tone: SchoolOneTone.pink),
  SchoolOneQuickTile(id: 'erp', label: 'ERP Navigator', subtitle: '25 web routes', icon: Icons.map_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'apps', label: 'Apps Center', subtitle: '6 role APKs', icon: Icons.apps_rounded, tone: SchoolOneTone.purple),
  SchoolOneQuickTile(id: 'reports', label: '360° Reports', subtitle: 'Tenant metrics', icon: Icons.analytics_outlined, tone: SchoolOneTone.yellow),
  SchoolOneQuickTile(id: 'settings', label: 'School Settings', subtitle: 'Tenant config', icon: Icons.settings_outlined, tone: SchoolOneTone.lime),
  SchoolOneQuickTile(id: 'sync', label: 'Cloud Sync', subtitle: 'Queue health', icon: Icons.cloud_sync_outlined, tone: SchoolOneTone.orange),
  SchoolOneQuickTile(id: 'storage', label: 'Storage Center', subtitle: 'Backups & S3', icon: Icons.storage_outlined, tone: SchoolOneTone.lavender),
];

@immutable
class CompanyPortalState {
  const CompanyPortalState({
    required this.localeCode,
    required this.orgName,
    required this.signedIn,
    required this.activeRole,
    required this.tenants,
    required this.tickets,
    required this.events,
    required this.notifications,
    required this.offlineMode,
    required this.loading,
    required this.isLiveConnected,
    this.errorMessage,
    this.connectedEmail,
  });

  final String localeCode;
  final String orgName;
  final bool signedIn;
  final SchoolOneDemoRole activeRole;
  final List<(String name, String plan, int students, String status)> tenants;
  final List<SchoolOneTicketItem> tickets;
  final List<SchoolOneEventItem> events;
  final List<SchoolOneNotificationItem> notifications;
  final bool offlineMode;
  final bool loading;
  final bool isLiveConnected;
  final String? errorMessage;
  final String? connectedEmail;

  int get unreadCount => notifications.where((n) => n.unread).length;
  int get trialCount => tenants.where((t) => t.$4 == 'Trial').length;
  int get totalStudents => tenants.fold<int>(0, (s, t) => s + t.$3);

  static const kbArticles = <SchoolOneKbArticle>[
    SchoolOneKbArticle(
      id: 'ckb-1',
      category: 'Multi-Tenancy',
      title: 'PostgreSQL RLS isolation across schools',
      body: 'Every school tenant is scoped by organization_id and school_id at the database policy level.',
    ),
    SchoolOneKbArticle(
      id: 'ckb-2',
      category: 'Integrations',
      title: 'Sandbox configuration placeholders',
      body: 'External gateways (UPI, WhatsApp BSP, SMS DLT, RTSP NVR) display honest configuration status until live secrets are provisioned.',
    ),
    SchoolOneKbArticle(
      id: 'ckb-3',
      category: 'Release Ops',
      title: 'Managing the 6 standalone role APKs',
      body: 'Parent, Student, Teacher, Driver, Admin, and Company build independently from the shared Flutter workspace.',
    ),
  ];

  CompanyPortalState copyWith({
    String? localeCode,
    bool? signedIn,
    SchoolOneDemoRole? activeRole,
    List<(String name, String plan, int students, String status)>? tenants,
    List<SchoolOneTicketItem>? tickets,
    List<SchoolOneNotificationItem>? notifications,
    bool? offlineMode,
    bool? loading,
    bool? isLiveConnected,
    String? errorMessage,
    bool clearError = false,
    String? connectedEmail,
  }) {
    return CompanyPortalState(
      localeCode: localeCode ?? this.localeCode,
      orgName: orgName,
      signedIn: signedIn ?? this.signedIn,
      activeRole: activeRole ?? this.activeRole,
      tenants: tenants ?? this.tenants,
      tickets: tickets ?? this.tickets,
      events: events,
      notifications: notifications ?? this.notifications,
      offlineMode: offlineMode ?? this.offlineMode,
      loading: loading ?? this.loading,
      isLiveConnected: isLiveConnected ?? this.isLiveConnected,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      connectedEmail: connectedEmail ?? this.connectedEmail,
    );
  }

  factory CompanyPortalState.initial() => CompanyPortalState(
        localeCode: 'en',
        orgName: 'CampusOS Cloud Platform',
        signedIn: true,
        activeRole: companyDemoRoles.first,
        offlineMode: false,
        loading: false,
        isLiveConnected: false,
        tenants: const [
          ('Sunrise Public School', 'Enterprise', 1248, 'Active'),
          ('Green Valley Academy', 'Pro', 890, 'Active'),
          ('Vidya Jyothi High School', 'Growth', 640, 'Trial'),
          ('Lotus International Campus', 'Enterprise', 1420, 'Active'),
        ],
        tickets: const [
          SchoolOneTicketItem(
            id: 'PLT-412',
            subject: 'Onboard Green Valley GPS telemetry bridge',
            category: 'Integrations',
            status: 'Open',
            slaLabel: '3h left',
          ),
          SchoolOneTicketItem(
            id: 'PLT-411',
            subject: 'Convert Vidya Jyothi trial to annual billing',
            category: 'Billing',
            status: 'In Progress',
            slaLabel: '12h left',
          ),
        ],
        events: const [
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '23',
            weekdayShort: 'Wed',
            title: 'CampusOS v2.4 Mobile Rollout',
            timeLabel: '07:00 PM',
            venue: 'Play Console Track',
          ),
          SchoolOneEventItem(
            monthShort: 'DEC',
            dayNumber: '31',
            weekdayShort: 'Thu',
            title: 'Quarterly Backup Restore Drill',
            timeLabel: '11:00 PM',
            venue: 'ap-south-1 DR',
          ),
        ],
        notifications: const [
          SchoolOneNotificationItem(
            id: 'cn-1',
            title: 'Trial expiring in 5 days: Vidya Jyothi High',
            body: 'Follow up with school trustee for annual plan renewal.',
            timeLabel: '20m ago',
            icon: Icons.warning_amber_rounded,
            unread: true,
            targetScreen: 'subscriptions',
          ),
          SchoolOneNotificationItem(
            id: 'cn-2',
            title: 'Backup snapshot verified (ap-south-1)',
            body: 'All 4 tenant schemas passed checksum verification.',
            timeLabel: '3h ago',
            icon: Icons.verified_outlined,
            unread: false,
            targetScreen: 'storage',
          ),
        ],
      );
}

CampusOsMobileRepository _defaultCompanyRepo() {
  final vault = MemoryTokenVault();
  final dio = createCampusOsDio(
    config: const CampusOsApiConfig(
      baseUrl: 'http://10.0.2.2:4000/api/v1',
      appRole: CampusOsAppRole.company,
    ),
    tokenVault: vault,
  );
  return CampusOsMobileRepository(dio: dio, tokenVault: vault);
}

class CompanyController extends StateNotifier<CompanyPortalState> {
  CompanyController([CampusOsMobileRepository? repository])
      : _repository = repository ?? _defaultCompanyRepo(),
        super(CompanyPortalState.initial());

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

  void createTicket(String subject, String category) {
    state = state.copyWith(
      tickets: [
        SchoolOneTicketItem(
          id: 'PLT-${413 + state.tickets.length}',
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
    if (s.contains('tenant') || s.contains('school')) {
      return '${state.tenants.length} schools active (${state.totalStudents} total students, ${state.trialCount} on trial).';
    }
    if (s.contains('trial') || s.contains('sub')) {
      return 'Trial alert: Vidya Jyothi High School (640 students) is expiring soon.';
    }
    if (s.contains('app') || s.contains('apk')) {
      return '6 standalone Flutter APKs: Parent, Student, Teacher, Driver, Admin (9 roles), and Company (5 roles).';
    }
    if (s.contains('integ')) {
      return 'External keys (UPI, WhatsApp BSP, SMS DLT, RTSP NVR) are sandbox placeholders pending production credentials.';
    }
    return 'Ask about "tenants", "trials", "APKs", or "integrations".';
  }

  Future<void> signInAndSync(String email, String password) async {
    state = state.copyWith(loading: true, clearError: true);
    try {
      await _repository.login(email: email.trim(), password: password);
      final orgs = await _repository.fetchPlatformOrganizations();
      await _repository.fetchIntegrationsOverview();
      await _repository.fetchSupportTickets();
      final mapped = orgs.isEmpty
          ? state.tenants
          : orgs
              .take(8)
              .map(
                (o) => (
                  o['name']?.toString() ?? 'School Tenant',
                  o['plan']?.toString() ?? 'Standard',
                  (o['studentCount'] as num?)?.toInt() ?? 0,
                  o['status']?.toString() ?? 'Active',
                ),
              )
              .toList(growable: false);
      state = state.copyWith(
        loading: false,
        signedIn: true,
        isLiveConnected: true,
        connectedEmail: email.trim(),
        tenants: mapped,
      );
    } catch (e) {
      state = state.copyWith(
        loading: false,
        errorMessage: 'Server unreachable ($e). Using local platform preview.',
      );
    }
  }
}

final companyControllerProvider =
    StateNotifierProvider<CompanyController, CompanyPortalState>(
  (ref) => CompanyController(),
);
