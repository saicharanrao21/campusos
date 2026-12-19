import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/admin_models.dart';
import 'src/admin_module_screens.dart';
import 'src/admin_screens.dart';

void main() {
  runApp(const ProviderScope(child: AdminApp()));
}

class AdminApp extends ConsumerStatefulWidget {
  const AdminApp({super.key});

  @override
  ConsumerState<AdminApp> createState() => _AdminAppState();
}

class _AdminAppState extends ConsumerState<AdminApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'students', label: 'Students 360', icon: Icons.groups_outlined),
    SchoolOneDrawerEntry(id: 'attendance', label: 'Attendance', icon: Icons.fact_check_outlined),
    SchoolOneDrawerEntry(id: 'fees', label: 'Fees & Dues', icon: Icons.account_balance_wallet_outlined),
    SchoolOneDrawerEntry(id: 'accounts', label: 'Accounts & GST', icon: Icons.receipt_long_outlined),
    SchoolOneDrawerEntry(id: 'exams', label: 'Exams & Publish', icon: Icons.workspace_premium_outlined),
    SchoolOneDrawerEntry(id: 'timetable', label: 'Timetable', icon: Icons.schedule_outlined),
    SchoolOneDrawerEntry(id: 'transport', label: 'Transport Fleet', icon: Icons.directions_bus_outlined),
    SchoolOneDrawerEntry(id: 'library', label: 'Library', icon: Icons.local_library_outlined),
    SchoolOneDrawerEntry(id: 'hostel', label: 'Hostel', icon: Icons.hotel_outlined),
    SchoolOneDrawerEntry(id: 'canteen', label: 'Canteen', icon: Icons.coffee_outlined),
    SchoolOneDrawerEntry(id: 'health', label: 'Health (Nurse)', icon: Icons.medical_services_outlined),
    SchoolOneDrawerEntry(id: 'frontdesk', label: 'Front Desk', icon: Icons.support_agent_outlined),
    SchoolOneDrawerEntry(id: 'hr', label: 'HR & Payroll', icon: Icons.badge_outlined),
    SchoolOneDrawerEntry(id: 'biometric', label: 'Biometric / QR', icon: Icons.fingerprint_outlined),
    SchoolOneDrawerEntry(id: 'admissions', label: 'Admission CRM', icon: Icons.person_add_outlined),
    SchoolOneDrawerEntry(id: 'inventory', label: 'Inventory', icon: Icons.inventory_2_outlined),
    SchoolOneDrawerEntry(id: 'gatepass', label: 'Gate Pass QR', icon: Icons.qr_code_outlined),
    SchoolOneDrawerEntry(id: 'idcards', label: 'ID Cards QR', icon: Icons.badge_rounded),
    SchoolOneDrawerEntry(id: 'certificates', label: 'Certificates', icon: Icons.description_outlined),
    SchoolOneDrawerEntry(id: 'alumni', label: 'Alumni', icon: Icons.school_outlined),
    SchoolOneDrawerEntry(id: 'compliance', label: 'Compliance', icon: Icons.verified_user_outlined),
    SchoolOneDrawerEntry(id: 'cctv', label: 'CCTV Status', icon: Icons.videocam_outlined),
    SchoolOneDrawerEntry(id: 'importexport', label: 'Import / Export', icon: Icons.import_export_outlined),
    SchoolOneDrawerEntry(id: 'reports', label: '360° Reports', icon: Icons.analytics_outlined),
    SchoolOneDrawerEntry(id: 'audit', label: 'Audit & Undo', icon: Icons.history_outlined),
    SchoolOneDrawerEntry(id: 'settings', label: 'Settings', icon: Icons.settings_outlined),
    SchoolOneDrawerEntry(id: 'tickets', label: 'Support Tickets', icon: Icons.confirmation_number_outlined),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(adminControllerProvider);
    final ctrl = ref.read(adminControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.activeRole.name.replaceAll(RegExp(r'^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+'), '').split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : _screen == 'calendar'
            ? 1
            : _screen == 'notifications'
                ? 2
                : 3;

    return MaterialApp(
      title: 'CampusOS · Admin',
      theme: SchoolOneTheme.light(),
      locale: locale,
      supportedLocales: CampusOsStrings.supportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Builder(
        builder: (innerCtx) => !state.signedIn
            ? SchoolOneRoleLoginScreen(
                appTitle: 'CampusOS Admin',
                schoolName: state.schoolName,
                roles: adminDemoRoles,
                onPickRole: (r) {
                  ctrl.selectRole(r);
                  setState(() => _screen = 'dashboard');
                },
                onApiSignIn: () => _openSignIn(innerCtx, ctrl),
              )
            : Scaffold(
                key: _scaffoldKey,
                drawer: SchoolOneDrawer(
                  userName: state.activeRole.name,
                  userTitle: state.activeRole.title,
                  roleLabel: '${state.activeRole.roleLabel} Portal',
                  activeId: _screen,
                  sectionTitle: 'School office (29)',
                  entries: _drawerEntries,
                  syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
                  onSelect: (id) {
                    _scaffoldKey.currentState?.closeDrawer();
                    setState(() => _screen = id);
                  },
                  onSwitchAccount: () {
                    _scaffoldKey.currentState?.closeDrawer();
                    ctrl.showRolePicker();
                  },
                  onSecondaryAction: () {
                    final next = state.localeCode == 'en'
                        ? 'te'
                        : state.localeCode == 'te'
                            ? 'hi'
                            : 'en';
                    ctrl.setLocale(next);
                  },
                  secondaryActionLabel: state.localeCode.toUpperCase(),
                ),
                body: Column(
                  children: [
                    if (_screen == 'dashboard')
                      SchoolOneHeroHeader(
                        portalTitle: 'Admin Portal',
                        greetingName: first,
                        subtitle: '${state.activeRole.roleLabel} · ${state.schoolName}',
                        userName: state.activeRole.name,
                        unreadCount: state.unreadCount,
                        onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
                        onOpenNotifications: () => setState(() => _screen = 'notifications'),
                        onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                        onSearchSubmitted: (q) => setState(() {
                          _searchQuery = q;
                          _screen = 'search';
                        }),
                        onSearchChanged: (q) {
                          if (q.trim().length >= 2) {
                            setState(() {
                              _searchQuery = q;
                              _screen = 'search';
                            });
                          }
                        },
                      )
                    else
                      SchoolOneInnerAppBar(
                        title: _screen.toUpperCase(),
                        subtitle: '${state.activeRole.roleLabel} · ${state.schoolName}',
                        userName: state.activeRole.name,
                        unreadCount: state.unreadCount,
                        onBack: () => setState(() => _screen = 'dashboard'),
                        onOpenNotifications: () => setState(() => _screen = 'notifications'),
                        onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                      ),
                    if (state.offlineMode)
                      const CampusOsOfflineBanner(
                        message: 'Offline mode · Actions queue locally until reconnected.',
                      ),
                    if (state.errorMessage != null)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                        child: CampusOsErrorPanel(message: state.errorMessage!),
                      ),
                    Expanded(
                      child: state.loading
                          ? const Center(child: CircularProgressIndicator())
                          : _buildBody(innerCtx, state, ctrl),
                    ),
                  ],
                ),
                bottomNavigationBar: SchoolOneBottomNav(
                  activeTab: activeTab,
                  unreadCount: state.unreadCount,
                  homeLabel: strings.homeLabel,
                  messagesLabel: strings.messagesLabel,
                  moreLabel: strings.moreLabel,
                  onHome: () => setState(() => _screen = 'dashboard'),
                  onCalendar: () => setState(() => _screen = 'calendar'),
                  onMessages: () => setState(() => _screen = 'notifications'),
                  onMore: () => _scaffoldKey.currentState?.openDrawer(),
                ),
              ),
      ),
    );
  }

  Widget _buildBody(BuildContext ctx, AdminPortalState state, AdminController ctrl) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: AdminDashboardBody(
            state: state,
            onTapTile: (id) => setState(() => _screen = id),
            onViewAllEvents: () => setState(() => _screen = 'calendar'),
            onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
            onSwitchRole: ctrl.showRolePicker,
          ),
        ),
      'notifications' => SchoolOneNotificationsView(
          items: state.notifications,
          onMarkAllRead: ctrl.markAllNotificationsRead,
          onTapItem: (n) {
            ctrl.markNotificationRead(n.id);
            if (n.targetScreen != null) setState(() => _screen = n.targetScreen!);
          },
        ),
      'search' => SchoolOneSearchView(
          initialQuery: _searchQuery,
          tiles: adminAllQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.activeRole.name}! Ask about campus attendance, fees, fleet, or exam publish status.',
          quickPrompts: const ['Attendance', 'Fees', 'Fleet', 'Exam publish'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: AdminPortalState.kbArticles),
      'tickets' => SchoolOneTicketsView(tickets: state.tickets, onCreateTicket: ctrl.createTicket),
      _ => AdminModuleScreen(
          screenId: _screen,
          state: state,
          onPublishExams: ctrl.publishExams,
          onLogVisitor: ctrl.logVisitorEntry,
          onUndoAudit: ctrl.undoLatestAudit,
          onOpenSignIn: () => _openSignIn(ctx, ctrl),
        ),
    };
  }

  void _openAccount(BuildContext ctx, AdminPortalState state, AdminController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.activeRole.name,
      title: state.activeRole.title,
      roleLabel: '${state.activeRole.roleLabel} Portal',
      schoolName: state.schoolName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _openSignIn(ctx, ctrl),
      onSwitchRole: ctrl.showRolePicker,
    );
  }

  Future<void> _openSignIn(BuildContext ctx, AdminController ctrl) async {
    final e = TextEditingController();
    final p = TextEditingController();
    await showDialog<void>(
      context: ctx,
      builder: (dCtx) => AlertDialog(
        title: const Text('Connect CampusOS Server'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: e, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 10),
            TextField(controller: p, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dCtx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              Navigator.of(dCtx).pop();
              await ctrl.signInAndSync(e.text, p.text);
            },
            child: const Text('Connect'),
          ),
        ],
      ),
    );
  }
}
