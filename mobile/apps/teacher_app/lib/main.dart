import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/teacher_extra_screens.dart';
import 'src/teacher_models.dart';
import 'src/teacher_screens.dart';

void main() {
  runApp(const ProviderScope(child: TeacherApp()));
}

class TeacherApp extends ConsumerStatefulWidget {
  const TeacherApp({super.key, this.syncEngine});

  final OfflineSyncEngine? syncEngine;

  @override
  ConsumerState<TeacherApp> createState() => _TeacherAppState();
}

class _TeacherAppState extends ConsumerState<TeacherApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _titles = <String, (String, String)>{
    'profile': ('Faculty Profile', 'Class 6B Coordinator'),
    'attendance': ('Attendance', 'Rapid 40-student roll-call'),
    'exams': ('Exams', 'Invigilation & duties'),
    'assignments': ('Assignments', 'Homework & lesson plans'),
    'lessons': ('Lesson Planner', 'Unit pacing & review'),
    'timetable': ('Timetable', 'Periods & substitutions'),
    'students': ('Students', 'Assigned sections'),
    'notices': ('Notices & Events', 'Circulars & DLT templates'),
    'calendar': ('Events & Calendar', 'Upcoming dates'),
    'behaviour': ('Behaviour', 'Merit & remarks'),
    'results': ('Marks Entry', 'Moderation gate'),
    'courses': ('Online Courses (LMS)', 'Assigned classes'),
    'cbt': ('Online Exams (CBT)', 'Question bank'),
    'liveclasses': ('Live Classes', 'Class room links'),
    'syllabus': ('Syllabus & Study', 'Completion scope'),
    'evaluation': ('Digital Evaluation', 'Pending scripts'),
    'assessments': ('Assessments', 'Rubrics & marks'),
    'labs': ('Labs', 'Lab bookings'),
    'rooms': ('Rooms', 'Room allocations'),
    'chat': ('Parent Chat', 'Direct messaging'),
    'leaves': ('My Leaves', 'Leave requests & balance'),
    'tickets': ('Support Tickets', 'Facilities & IT help'),
    'ai': ('AI Assistant', 'Grounded faculty helper'),
    'kb': ('Knowledge Base', 'Guides & policies'),
    'search': ('Search', 'Find modules & events'),
    'notifications': ('Messages & Alerts', 'Faculty updates'),
  };

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'attendance', label: 'Attendance', icon: Icons.fact_check_outlined),
    SchoolOneDrawerEntry(id: 'results', label: 'Marks Entry', icon: Icons.grading_outlined),
    SchoolOneDrawerEntry(id: 'assignments', label: 'Assignments', icon: Icons.edit_note_outlined),
    SchoolOneDrawerEntry(id: 'lessons', label: 'Lesson Planner', icon: Icons.menu_book_outlined),
    SchoolOneDrawerEntry(id: 'timetable', label: 'Timetable', icon: Icons.schedule_outlined),
    SchoolOneDrawerEntry(id: 'students', label: 'Students', icon: Icons.groups_outlined),
    SchoolOneDrawerEntry(id: 'liveclasses', label: 'Live Classes', icon: Icons.videocam_outlined),
    SchoolOneDrawerEntry(id: 'syllabus', label: 'Syllabus & Study', icon: Icons.auto_stories_outlined),
    SchoolOneDrawerEntry(id: 'evaluation', label: 'Digital Evaluation', icon: Icons.rate_review_outlined),
    SchoolOneDrawerEntry(id: 'assessments', label: 'Assessments', icon: Icons.checklist_outlined),
    SchoolOneDrawerEntry(id: 'labs', label: 'Labs', icon: Icons.science_outlined),
    SchoolOneDrawerEntry(id: 'rooms', label: 'Rooms', icon: Icons.meeting_room_outlined),
    SchoolOneDrawerEntry(id: 'chat', label: 'Parent Chat', icon: Icons.chat_outlined),
    SchoolOneDrawerEntry(id: 'leaves', label: 'My Leaves', icon: Icons.event_busy_outlined),
    SchoolOneDrawerEntry(id: 'tickets', label: 'Tickets', icon: Icons.confirmation_number_outlined),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final provider = teacherControllerProvider(widget.syncEngine);
    final state = ref.watch(provider);
    final ctrl = ref.read(provider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.teacherName.split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : (_screen == 'calendar' || _screen == 'notices')
            ? 1
            : (_screen == 'notifications' || _screen == 'chat')
                ? 2
                : 3;
    final hdr = _titles[_screen] ?? ('Teacher Portal', state.schoolName);

    return MaterialApp(
      title: 'CampusOS · Teacher',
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
                appTitle: 'CampusOS Teacher',
                subtitle: 'Offline roll-call, conflict review, marks moderation & parent chat.',
                loading: state.loading,
                errorMessage: state.errorMessage,
                onSignIn: ctrl.signInAndSync,
              )
            : Scaffold(
          key: _scaffoldKey,
          drawer: SchoolOneDrawer(
            userName: state.teacherName,
            userTitle: 'Class 6B Coordinator · Mathematics',
            roleLabel: 'Teacher Portal',
            activeId: _screen,
            sectionTitle: 'My classroom',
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
                  portalTitle: 'Teacher Portal',
                  greetingName: first,
                  subtitle: 'Class 6B Coordinator · 4 periods today',
                  userName: state.teacherName,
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
                  userName: state.teacherName,
                  unreadCount: state.unreadCount,
                  onBack: () => setState(() => _screen = 'dashboard'),
                  onOpenNotifications: () => setState(() => _screen = 'notifications'),
                  onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                ),
              if (state.offlineMode)
                const CampusOsOfflineBanner(
                  message: 'Offline mode · Attendance marks queue deterministically until synced.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                  child: CampusOsErrorPanel(message: state.errorMessage!),
                ),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                decoration: const BoxDecoration(
                  color: SchoolOneColors.surface,
                  border: Border(bottom: BorderSide(color: SchoolOneColors.line)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        state.sectionName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: CampusOsOfflineIndicator(
                        state: state.queueState,
                        queuedCount: state.indicatorCount,
                      ),
                    ),
                  ],
                ),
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
            homeLabel: strings.todayLabel,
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

  Widget _buildBody(
    BuildContext ctx,
    TeacherPortalState state,
    TeacherController ctrl,
    CampusOsStrings strings,
  ) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: TeacherDashboardBody(
            state: state,
            onTapTile: (id) => setState(() => _screen = id),
            onViewAllEvents: () => setState(() => _screen = 'calendar'),
            onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
          ),
        ),
      'attendance' => TeacherAttendanceScreen(
          state: state,
          strings: strings,
          onMarkAllPresent: () => ctrl.markAllPresent(),
          onCycleStudent: (id) => ctrl.cycleStudentMark(id),
          onSyncQueue: () => ctrl.syncOfflineQueue(),
          onResolveConflicts: () => ctrl.resolveConflictKeepServer(),
        ),
      'results' => TeacherMarksScreen(
          state: state,
          onAdjustScore: ctrl.adjustStudentScore,
          onSubmitModeration: ctrl.submitModerationGate,
        ),
      'chat' => TeacherChatScreen(state: state, onSend: ctrl.sendChat),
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
          tiles: teacherQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.teacherName.split(' ').first}! Ask about attendance, marks moderation, or leave balance.',
          quickPrompts: const ['Attendance', 'Marks moderation', 'Leave balance'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: TeacherPortalState.kbArticles),
      'tickets' => SchoolOneTicketsView(tickets: state.tickets, onCreateTicket: ctrl.createTicket),
      _ => TeacherModuleScreen(
          screenId: _screen,
          state: state,
          onAddTask: ctrl.addTask,
          onApplyLeave: ctrl.applyLeave,
          onOpenSignIn: () => _openSignInDialog(ctx, ctrl),
        ),
    };
  }

  void _openAccount(BuildContext ctx, TeacherPortalState state, TeacherController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.teacherName,
      title: 'Class 6B Coordinator · Mathematics',
      roleLabel: 'Teacher Portal',
      schoolName: state.schoolName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _openSignInDialog(ctx, ctrl),
    );
  }

  Future<void> _openSignInDialog(BuildContext context, TeacherController ctrl) async {
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Faculty Sign-In'),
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
