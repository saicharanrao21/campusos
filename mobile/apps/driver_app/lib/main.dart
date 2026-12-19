import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/driver_models.dart';
import 'src/driver_screens.dart';

void main() {
  runApp(const ProviderScope(child: DriverApp()));
}

class DriverApp extends ConsumerStatefulWidget {
  const DriverApp({super.key});

  @override
  ConsumerState<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends ConsumerState<DriverApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _titles = <String, (String, String)>{
    'profile': ('Driver Profile', 'Vehicle & permit info'),
    'transport': ('Transport Trip', 'Live map, stops & SOS'),
    'calendar': ('Safety Calendar', 'Upcoming route drills'),
    'notifications': ('Route Alerts', 'Dispatch updates'),
    'kb': ('Knowledge Base', 'Safety & PIN guides'),
    'ai': ('AI Assistant', 'Route helper'),
    'search': ('Search', 'Find modules & events'),
  };

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'transport', label: 'Transport', icon: Icons.directions_bus_outlined),
    SchoolOneDrawerEntry(id: 'calendar', label: 'Events', icon: Icons.event_outlined),
    SchoolOneDrawerEntry(id: 'profile', label: 'Profile', icon: Icons.person_outline),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(driverControllerProvider);
    final ctrl = ref.read(driverControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.driverName.split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : _screen == 'calendar'
            ? 1
            : _screen == 'notifications'
                ? 2
                : 3;
    final hdr = _titles[_screen] ?? ('Driver Portal', state.schoolName);

    return MaterialApp(
      title: 'CampusOS · Driver',
      theme: SchoolOneTheme.light(),
      locale: locale,
      supportedLocales: CampusOsStrings.supportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Builder(
        builder: (innerCtx) => (!kDebugMode && !state.isLiveConnected)
            ? SchoolOneReleaseAuthGate(
                appTitle: 'CampusOS Driver',
                subtitle: 'Assigned route, pre-trip safety check, boarding & SOS dispatch.',
                loading: state.loading,
                errorMessage: state.errorMessage,
                onSignIn: ctrl.signInAndSync,
              )
            : Scaffold(
          key: _scaffoldKey,
          drawer: SchoolOneDrawer(
            userName: state.driverName,
            userTitle: '${state.busLabel} · ${state.routeTitle}',
            roleLabel: 'Driver Portal',
            activeId: _screen,
            sectionTitle: 'My route',
            entries: _drawerEntries,
            syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
            onSelect: (id) {
              _scaffoldKey.currentState?.closeDrawer();
              setState(() => _screen = id);
            },
            onSwitchAccount: () {
              _scaffoldKey.currentState?.closeDrawer();
              _openAccount(innerCtx, state, ctrl);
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
                  portalTitle: 'Driver Portal',
                  greetingName: first,
                  subtitle: '${state.busLabel} · ${state.routeTitle}',
                  userName: state.driverName,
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
                  title: hdr.$1,
                  subtitle: hdr.$2,
                  userName: state.driverName,
                  unreadCount: state.unreadCount,
                  onBack: () => setState(() => _screen = 'dashboard'),
                  onOpenNotifications: () => setState(() => _screen = 'notifications'),
                  onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                ),
              if (state.offlineMode)
                const CampusOsOfflineBanner(
                  message: 'Dead-zone mode active · GPS pings & boarding logs queued locally.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                  child: CampusOsErrorPanel(message: state.errorMessage!),
                ),
              Expanded(
                child: state.loading
                    ? const Center(child: CircularProgressIndicator())
                    : _buildBody(innerCtx, state, ctrl, strings),
              ),
            ],
          ),
          bottomNavigationBar: SchoolOneBottomNav(
            activeTab: activeTab,
            unreadCount: state.unreadCount,
            homeLabel: strings.tripLabel,
            messagesLabel: strings.alertsLabel,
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

  Widget _buildBody(
    BuildContext ctx,
    DriverPortalState state,
    DriverController ctrl,
    CampusOsStrings strings,
  ) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: DriverDashboardBody(
            state: state,
            onTapTile: (id) => setState(() => _screen = id),
            onOpenShift: (mode) {
              ctrl.setShiftMode(mode);
              setState(() => _screen = 'transport');
            },
            onViewAllEvents: () => setState(() => _screen = 'calendar'),
            onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
          ),
        ),
      'transport' => DriverTransportScreen(
          state: state,
          strings: strings,
          onShiftChanged: ctrl.setShiftMode,
          onTogglePrecheck: ctrl.togglePrecheck,
          onStartTrip: ctrl.startMorningTrip,
          onMoveNextStop: ctrl.moveToNextStop,
          onQueueGpsPing: ctrl.queueGpsTelemetryPing,
          onToggleStop: ctrl.markStopReached,
          onVerifyRider: (id) => ctrl.verifyRider(id),
          onDropoffRider: (id) => ctrl.verifyRider(id, target: RiderBoardingState.droppedOff),
          onFinishReconciliation: ctrl.finishTripReconciliation,
          onToggleSos: ctrl.toggleSosAlert,
          onOpenIncidentDialog: () => _openIncidentDialog(ctx, ctrl),
        ),
      'calendar' => ListView(
          padding: const EdgeInsets.all(14),
          children: [
            const SchoolOneSectionHead(title: 'Upcoming Safety Drills & Events'),
            const SizedBox(height: 8),
            SchoolOneEventsCard(events: state.events, onViewAll: () {}),
          ],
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
          tiles: driverQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.driverName.split(' ').first}! Ask about your next stop, riders boarded, or safety check.',
          quickPrompts: const ['Next stop', 'Riders', 'Safety check'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: DriverPortalState.kbArticles),
      _ => DriverProfileScreen(
          state: state,
          strings: strings,
          onToggleGps: ctrl.toggleGpsUnavailable,
          onToggleOffline: ctrl.toggleOfflineMode,
          onOpenSignIn: () => _openSignInDialog(ctx, ctrl),
        ),
    };
  }

  void _openAccount(BuildContext ctx, DriverPortalState state, DriverController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.driverName,
      title: '${state.busLabel} · ${state.routeTitle}',
      roleLabel: 'Driver Portal',
      schoolName: state.schoolName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _openSignInDialog(ctx, ctrl),
    );
  }

  Future<void> _openIncidentDialog(BuildContext context, DriverController ctrl) async {
    String cat = 'Traffic Delay';
    final notesCtrl = TextEditingController(text: '10 min congestion near Kaman Chowk');
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: const Text('Log Trip Delay / Incident'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: cat,
                items: const [
                  DropdownMenuItem(value: 'Traffic Delay', child: Text('Traffic Delay')),
                  DropdownMenuItem(value: 'Vehicle Check', child: Text('Vehicle Check')),
                  DropdownMenuItem(value: 'Student Absent', child: Text('Student Absent')),
                ],
                onChanged: (v) {
                  if (v != null) setDlgState(() => cat = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(controller: notesCtrl, decoration: const InputDecoration(labelText: 'Notes')),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () {
                ctrl.logIncident(cat, notesCtrl.text);
                Navigator.of(ctx).pop();
              },
              child: const Text('Log Incident'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openSignInDialog(BuildContext context, DriverController ctrl) async {
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Driver Route Sign-In'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 10),
            TextField(controller: passCtrl, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () async {
              Navigator.of(ctx).pop();
              await ctrl.signInAndSync(emailCtrl.text, passCtrl.text);
            },
            child: const Text('Connect'),
          ),
        ],
      ),
    );
  }
}
