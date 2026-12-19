import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/company_models.dart';
import 'src/company_module_screens.dart';
import 'src/company_screens.dart';

void main() {
  runApp(const ProviderScope(child: CompanyApp()));
}

class CompanyApp extends ConsumerStatefulWidget {
  const CompanyApp({super.key});

  @override
  ConsumerState<CompanyApp> createState() => _CompanyAppState();
}

class _CompanyAppState extends ConsumerState<CompanyApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'subscriptions', label: 'Subscriptions', icon: Icons.workspace_premium_outlined),
    SchoolOneDrawerEntry(id: 'integrations', label: 'Integrations', icon: Icons.hub_outlined),
    SchoolOneDrawerEntry(id: 'billing', label: 'Platform Billing', icon: Icons.account_balance_outlined),
    SchoolOneDrawerEntry(id: 'tickets', label: 'Support Tickets', icon: Icons.confirmation_number_outlined),
    SchoolOneDrawerEntry(id: 'erp', label: 'ERP Navigator', icon: Icons.map_outlined),
    SchoolOneDrawerEntry(id: 'apps', label: 'Apps Center', icon: Icons.apps_rounded),
    SchoolOneDrawerEntry(id: 'reports', label: '360° Reports', icon: Icons.analytics_outlined),
    SchoolOneDrawerEntry(id: 'sync', label: 'Cloud Sync', icon: Icons.cloud_sync_outlined),
    SchoolOneDrawerEntry(id: 'storage', label: 'Storage Center', icon: Icons.storage_outlined),
    SchoolOneDrawerEntry(id: 'settings', label: 'Settings', icon: Icons.settings_outlined),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(companyControllerProvider);
    final ctrl = ref.read(companyControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.activeRole.name.split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : _screen == 'calendar'
            ? 1
            : _screen == 'notifications'
                ? 2
                : 3;

    return MaterialApp(
      title: 'CampusOS · Company',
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
                appTitle: 'CampusOS Company',
                schoolName: state.orgName,
                roles: companyDemoRoles,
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
                  roleLabel: state.activeRole.roleLabel,
                  activeId: _screen,
                  sectionTitle: 'Platform suite',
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
                        portalTitle: 'Platform Portal',
                        greetingName: first,
                        subtitle: '${state.activeRole.roleLabel} · ${state.tenants.length} schools',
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
                        subtitle: '${state.activeRole.roleLabel} · ${state.orgName}',
                        userName: state.activeRole.name,
                        unreadCount: state.unreadCount,
                        onBack: () => setState(() => _screen = 'dashboard'),
                        onOpenNotifications: () => setState(() => _screen = 'notifications'),
                        onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                      ),
                    if (state.offlineMode)
                      const CampusOsOfflineBanner(
                        message: 'Offline preview · Changes queue until reconnected.',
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

  Widget _buildBody(BuildContext ctx, CompanyPortalState state, CompanyController ctrl) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: CompanyDashboardBody(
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
          tiles: companyQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.activeRole.name.split(' ').first}! Ask about tenants, trials, APKs, or integrations.',
          quickPrompts: const ['Tenants', 'Trials', 'APKs', 'Integrations'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: CompanyPortalState.kbArticles),
      'tickets' => SchoolOneTicketsView(tickets: state.tickets, onCreateTicket: ctrl.createTicket),
      _ => CompanyModuleScreen(
          screenId: _screen,
          state: state,
          onOpenSignIn: () => _openSignIn(ctx, ctrl),
        ),
    };
  }

  void _openAccount(BuildContext ctx, CompanyPortalState state, CompanyController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.activeRole.name,
      title: state.activeRole.title,
      roleLabel: state.activeRole.roleLabel,
      schoolName: state.orgName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _openSignIn(ctx, ctrl),
      onSwitchRole: ctrl.showRolePicker,
    );
  }

  Future<void> _openSignIn(BuildContext ctx, CompanyController ctrl) async {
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
