import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/parent_extra_screens.dart';
import 'src/parent_models.dart';
import 'src/parent_screens.dart';

void main() {
  runApp(const ProviderScope(child: ParentApp()));
}

class ParentApp extends ConsumerStatefulWidget {
  const ParentApp({super.key});

  @override
  ConsumerState<ParentApp> createState() => _ParentAppState();
}

class _ParentAppState extends ConsumerState<ParentApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _titles = <String, (String, String)>{
    'profile': ('Student Profile', 'Child 360 summary'),
    'attendance': ('Attendance', 'Daily record & leave requests'),
    'fees': ('Fees Details', 'Invoices, payments & QR receipts'),
    'exams': ('Exams', 'Datesheet & hall ticket'),
    'results': ('Results', 'Grade sheet & NEP HPC'),
    'timetable': ('Timetable', 'Class schedule'),
    'homework': ('Assignments', 'Homework tracker'),
    'transport': ('Transport', 'Live bus position and ETA'),
    'notices': ('Notices & Events', 'Circulars & PTM'),
    'calendar': ('Notices & Events', 'Upcoming calendar & circulars'),
    'library': ('Library', 'Books & dues'),
    'canteen': ('Canteen', 'Wallet & meals'),
    'chat': ('Parent Chat', 'Direct teacher messages'),
    'health': ('Health', 'Medical records'),
    'behaviour': ('Behaviour', 'Teacher remarks'),
    'gatepass': ('Gate Pass', 'Outpass & QR pickup'),
    'certificates': ('Certificates', 'Bonafide & QR verification'),
    'surveys': ('Surveys', 'Feedback & NPS'),
    'consents': ('DPDP Consents', 'Privacy controls'),
    'ai': ('AI Assistant', 'Grounded family assistant'),
    'kb': ('Knowledge Base', 'Help articles'),
    'tickets': ('Support Tickets', 'Help & SLA'),
    'search': ('Search', 'Find modules & events'),
    'notifications': ('Messages & Alerts', 'Unread school updates'),
  };

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'attendance', label: 'Attendance', icon: Icons.calendar_today_outlined),
    SchoolOneDrawerEntry(id: 'fees', label: 'Fees Details', icon: Icons.account_balance_wallet_outlined),
    SchoolOneDrawerEntry(id: 'exams', label: 'Exams', icon: Icons.menu_book_outlined),
    SchoolOneDrawerEntry(id: 'results', label: 'Results', icon: Icons.workspace_premium_outlined),
    SchoolOneDrawerEntry(id: 'timetable', label: 'Timetable', icon: Icons.schedule_outlined),
    SchoolOneDrawerEntry(id: 'homework', label: 'Assignments', icon: Icons.edit_note_outlined),
    SchoolOneDrawerEntry(id: 'transport', label: 'Transport', icon: Icons.directions_bus_outlined),
    SchoolOneDrawerEntry(id: 'library', label: 'Library', icon: Icons.local_library_outlined),
    SchoolOneDrawerEntry(id: 'canteen', label: 'Canteen', icon: Icons.coffee_outlined),
    SchoolOneDrawerEntry(id: 'chat', label: 'Parent Chat', icon: Icons.chat_outlined),
    SchoolOneDrawerEntry(id: 'health', label: 'Health', icon: Icons.favorite_outline),
    SchoolOneDrawerEntry(id: 'behaviour', label: 'Behaviour', icon: Icons.star_outline_rounded),
    SchoolOneDrawerEntry(id: 'gatepass', label: 'Gate Pass', icon: Icons.qr_code_outlined),
    SchoolOneDrawerEntry(id: 'certificates', label: 'Certificates', icon: Icons.description_outlined),
    SchoolOneDrawerEntry(id: 'surveys', label: 'Surveys', icon: Icons.rate_review_outlined),
    SchoolOneDrawerEntry(id: 'consents', label: 'DPDP Consents', icon: Icons.shield_outlined),
    SchoolOneDrawerEntry(id: 'tickets', label: 'Support Tickets', icon: Icons.confirmation_number_outlined),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(parentControllerProvider);
    final ctrl = ref.read(parentControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.parentName.replaceAll(RegExp(r'^(Mr\.|Mrs\.|Ms\.)\s+'), '').split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : (_screen == 'calendar' || _screen == 'notices')
            ? 1
            : (_screen == 'notifications' || _screen == 'chat')
                ? 2
                : 3;
    final hdr = _titles[_screen] ?? ('Parent Portal', state.schoolName);

    return MaterialApp(
      title: 'CampusOS · Parent',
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
                appTitle: 'CampusOS Parent',
                subtitle: 'Verified family portal for attendance, fees, live bus ETA & consents.',
                loading: state.loading,
                errorMessage: state.errorMessage,
                onSignIn: ctrl.signInAndSync,
              )
            : Scaffold(
          key: _scaffoldKey,
          drawer: SchoolOneDrawer(
            userName: state.parentName,
            userTitle: '${state.children.length} enrolled children · ${state.schoolName}',
            roleLabel: 'Parent Portal',
            activeId: _screen,
            sectionTitle: 'My school',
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
                  portalTitle: 'Parent Portal',
                  greetingName: first,
                  subtitle: 'Have a great day ahead!',
                  userName: state.parentName,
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
                  userName: state.parentName,
                  unreadCount: state.unreadCount,
                  onBack: () => setState(() => _screen = 'dashboard'),
                  onOpenNotifications: () => setState(() => _screen = 'notifications'),
                  onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                ),
              if (state.offlineMode)
                const CampusOsOfflineBanner(
                  message: 'Offline mode · Requests queue locally until reconnected.',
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

  Widget _buildBody(BuildContext ctx, ParentPortalState state, ParentController ctrl) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: ParentDashboardBody(
            state: state,
            onTapTile: (id) => setState(() => _screen = id),
            onSelectChild: ctrl.selectChild,
            onViewAllEvents: () => setState(() => _screen = 'calendar'),
            onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
          ),
        ),
      'transport' => ParentTransportScreen(state: state, onSelectChild: ctrl.selectChild),
      'fees' => ParentFeesScreen(
          state: state,
          onSelectChild: ctrl.selectChild,
          onPayInvoice: (inv) => _showPaySheet(ctx, ctrl, inv),
        ),
      'attendance' => ParentAttendanceScreen(
          state: state,
          onSelectChild: ctrl.selectChild,
          onOpenLeaveDialog: () => _showLeaveDialog(ctx, ctrl),
        ),
      'results' => ParentResultsScreen(state: state, onSelectChild: ctrl.selectChild),
      'timetable' => ParentTimetableScreen(state: state, onSelectChild: ctrl.selectChild),
      'homework' => ParentHomeworkScreen(
          state: state,
          onSelectChild: ctrl.selectChild,
          onToggle: ctrl.toggleHomework,
        ),
      'calendar' || 'notices' => ParentNoticesScreen(
          state: state,
          onAcknowledge: (id) async {
            await ctrl.acknowledgeMessage(id);
            if (ctx.mounted) {
              ScaffoldMessenger.of(ctx).showSnackBar(
                const SnackBar(content: Text('Circular acknowledged')),
              );
            }
          },
        ),
      'chat' => ParentChatScreen(state: state, onSend: ctrl.sendChat),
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
          tiles: parentQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.parentName.split(' ').last}! Ask about fees due, attendance, bus status, results, or canteen meal ledger.',
          quickPrompts: const ['Fees due', 'Attendance', 'Bus status', 'Results', 'Canteen meal ledger'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: ParentPortalState.kbArticles),
      'tickets' => SchoolOneTicketsView(
          tickets: state.tickets,
          onCreateTicket: ctrl.createTicket,
        ),
      _ => ParentCampusModuleScreen(
          screenId: _screen,
          state: state,
          onSelectChild: ctrl.selectChild,
          onTopUpCanteen: ctrl.topUpCanteen,
          onRequestGatePass: ctrl.requestGatePass,
          onToggleConsent: ctrl.toggleConsent,
          onSurveyRate: ctrl.submitSurveyRating,
        ),
    };
  }

  void _openAccount(BuildContext ctx, ParentPortalState state, ParentController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.parentName,
      title: 'Parent & Guardian · ${state.children.length} children',
      roleLabel: 'Parent Portal',
      schoolName: state.schoolName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _showSignIn(ctx, ctrl),
    );
  }

  Future<void> _showPaySheet(BuildContext ctx, ParentController ctrl, FeeInvoice inv) async {
    String method = 'UPI';
    await showModalBottomSheet<void>(
      context: ctx,
      builder: (sCtx) => StatefulBuilder(
        builder: (sCtx, setS) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Pay ${inv.title}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text('${inv.id} · ₹${inv.amountInr}'),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: ['UPI', 'Card', 'NetBanking']
                    .map((m) => ChoiceChip(label: Text(m), selected: method == m, onSelected: (_) => setS(() => method = m)))
                    .toList(growable: false),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () {
                    ctrl.payInvoice(inv.id, method: method);
                    Navigator.of(sCtx).pop();
                    ScaffoldMessenger.of(ctx).showSnackBar(
                      SnackBar(content: Text('Payment confirmed via $method · QR receipt ready')),
                    );
                  },
                  child: Text('Confirm ₹${inv.amountInr} Payment'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showLeaveDialog(BuildContext ctx, ParentController ctrl) async {
    final dateCtrl = TextEditingController(text: '20 Dec 2026');
    final reasonCtrl = TextEditingController(text: 'Family event');
    await showDialog<void>(
      context: ctx,
      builder: (dCtx) => AlertDialog(
        title: const Text('Submit Leave Request'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: dateCtrl, decoration: const InputDecoration(labelText: 'Date / Duration')),
            const SizedBox(height: 10),
            TextField(controller: reasonCtrl, decoration: const InputDecoration(labelText: 'Reason')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(dCtx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              ctrl.submitLeave(dateCtrl.text, reasonCtrl.text);
              Navigator.of(dCtx).pop();
            },
            child: const Text('Submit'),
          ),
        ],
      ),
    );
  }

  Future<void> _showSignIn(BuildContext ctx, ParentController ctrl) async {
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
