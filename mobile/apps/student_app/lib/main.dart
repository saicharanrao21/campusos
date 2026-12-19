import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/student_extra_screens.dart';
import 'src/student_models.dart';
import 'src/student_screens.dart';

void main() {
  runApp(const ProviderScope(child: StudentApp()));
}

class StudentApp extends ConsumerStatefulWidget {
  const StudentApp({super.key});

  @override
  ConsumerState<StudentApp> createState() => _StudentAppState();
}

class _StudentAppState extends ConsumerState<StudentApp> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String _screen = 'dashboard';
  String _searchQuery = '';

  static const _titles = <String, (String, String)>{
    'profile': ('Profile', 'Digital student ID pass'),
    'attendance': ('Attendance', 'Daily presence & calendar'),
    'exams': ('Exams', 'Datesheet & CBT tests'),
    'cbt': ('Online Exams (CBT)', 'Pre-flight & timed quizzes'),
    'results': ('Results', 'Published scores & NEP HPC'),
    'timetable': ('Timetable', 'Weekly class schedule'),
    'homework': ('Assignments', 'Submission windows & quizzes'),
    'transport': ('Transport', 'Live bus route & stops'),
    'library': ('Library', 'Loans & returns'),
    'canteen': ('Canteen', 'Wallet & menu'),
    'health': ('Health', 'Wellness & screening notes'),
    'notices': ('Notices & Events', 'School updates'),
    'calendar': ('Events & Calendar', 'Upcoming dates'),
    'courses': ('Online Courses (LMS)', 'Module progress'),
    'liveclasses': ('Live Classes', 'Upcoming & active rooms'),
    'syllabus': ('Syllabus & Study', 'Subject completion'),
    'behaviour': ('Behaviour', 'Merit & teacher remarks'),
    'ai': ('AI Assistant', 'Grounded study helper'),
    'kb': ('Knowledge Base', 'Guides & FAQs'),
    'search': ('Search', 'Find modules & events'),
    'notifications': ('Messages & Alerts', 'School notifications'),
  };

  static const _drawerEntries = <SchoolOneDrawerEntry>[
    SchoolOneDrawerEntry(id: 'attendance', label: 'Attendance', icon: Icons.calendar_today_outlined),
    SchoolOneDrawerEntry(id: 'timetable', label: 'Timetable', icon: Icons.schedule_outlined),
    SchoolOneDrawerEntry(id: 'homework', label: 'Assignments', icon: Icons.edit_note_outlined),
    SchoolOneDrawerEntry(id: 'courses', label: 'Online Courses (LMS)', icon: Icons.play_lesson_outlined),
    SchoolOneDrawerEntry(id: 'cbt', label: 'Online Exams (CBT)', icon: Icons.quiz_outlined),
    SchoolOneDrawerEntry(id: 'liveclasses', label: 'Live Classes', icon: Icons.videocam_outlined),
    SchoolOneDrawerEntry(id: 'syllabus', label: 'Syllabus & Study', icon: Icons.auto_stories_outlined),
    SchoolOneDrawerEntry(id: 'results', label: 'Results', icon: Icons.workspace_premium_outlined),
    SchoolOneDrawerEntry(id: 'transport', label: 'Transport', icon: Icons.directions_bus_outlined),
    SchoolOneDrawerEntry(id: 'library', label: 'Library', icon: Icons.local_library_outlined),
    SchoolOneDrawerEntry(id: 'canteen', label: 'Canteen', icon: Icons.coffee_outlined),
    SchoolOneDrawerEntry(id: 'behaviour', label: 'Behaviour', icon: Icons.star_outline_rounded),
    SchoolOneDrawerEntry(id: 'health', label: 'Health', icon: Icons.favorite_outline),
    SchoolOneDrawerEntry(id: 'kb', label: 'Knowledge Base', icon: Icons.help_outline),
    SchoolOneDrawerEntry(id: 'ai', label: 'AI Assistant', icon: Icons.auto_awesome_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(studentControllerProvider);
    final ctrl = ref.read(studentControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);
    final first = state.studentName.split(' ').first;
    final activeTab = _screen == 'dashboard'
        ? 0
        : (_screen == 'calendar' || _screen == 'notices')
            ? 1
            : _screen == 'notifications'
                ? 2
                : 3;
    final hdr = _titles[_screen] ?? ('Student Portal', state.schoolName);

    return MaterialApp(
      title: 'CampusOS · Student',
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
                appTitle: 'CampusOS Student',
                subtitle: 'Timetable, assignments, CBT exams, LMS & NEP 2020 progress.',
                loading: state.loading,
                errorMessage: state.errorMessage,
                onSignIn: ctrl.signInAndSync,
              )
            : Scaffold(
          key: _scaffoldKey,
          drawer: SchoolOneDrawer(
            userName: state.studentName,
            userTitle: '${state.classSection} · Roll ${state.rollNo}',
            roleLabel: 'Student Portal',
            activeId: _screen,
            sectionTitle: 'My learning',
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
                  portalTitle: 'Student Portal',
                  greetingName: first,
                  subtitle: '${state.classSection} · Have a great day ahead!',
                  userName: state.studentName,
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
                  userName: state.studentName,
                  unreadCount: state.unreadCount,
                  onBack: () => setState(() => _screen = 'dashboard'),
                  onOpenNotifications: () => setState(() => _screen = 'notifications'),
                  onOpenAccount: () => _openAccount(innerCtx, state, ctrl),
                ),
              if (state.offlineMode)
                const CampusOsOfflineBanner(
                  message: 'Offline mode · Viewing cached timetable and study materials.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                  child: CampusOsErrorPanel(
                    message: state.errorMessage!,
                    onRetry: ctrl.refreshFromApi,
                  ),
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

  Widget _buildBody(BuildContext ctx, StudentPortalState state, StudentController ctrl) {
    return switch (_screen) {
      'dashboard' => SingleChildScrollView(
          child: StudentDashboardBody(
            state: state,
            onTapTile: (id) => setState(() => _screen = id),
            onViewAllEvents: () => setState(() => _screen = 'calendar'),
            onOpenDrawer: () => _scaffoldKey.currentState?.openDrawer(),
          ),
        ),
      'timetable' => StudentTimetableScreen(state: state),
      'homework' => StudentTasksScreen(
          state: state,
          onSubmitAssignment: (id) async {
            await ctrl.submitAssignment(id);
            if (ctx.mounted) {
              ScaffoldMessenger.of(ctx).showSnackBar(
                const SnackBar(content: Text('Assignment submitted cleanly')),
              );
            }
          },
          onLaunchQuiz: (q) => _openQuizDialog(ctx, ctrl, q),
        ),
      'results' => StudentResultsScreen(state: state),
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
          tiles: studentQuickTiles,
          events: state.events,
          onSelectTile: (t) => setState(() => _screen = t.id),
        ),
      'ai' => SchoolOneAiAssistantView(
          greeting: 'Hello ${state.studentName.split(' ').first}! Ask about homework, results, bus status, attendance, or live classes.',
          quickPrompts: const ['Homework', 'Results', 'Bus status', 'Attendance', 'Live classes'],
          answerBuilder: ctrl.aiAnswer,
        ),
      'kb' => const SchoolOneKbView(articles: StudentPortalState.kbArticles),
      _ => StudentModuleScreen(
          screenId: _screen,
          state: state,
          onLaunchQuiz: (q) => _openQuizDialog(ctx, ctrl, q),
          onOpenSignIn: () => _openSignInDialog(ctx, ctrl),
        ),
    };
  }

  void _openAccount(BuildContext ctx, StudentPortalState state, StudentController ctrl) {
    showSchoolOneAccountSheet(
      context: ctx,
      name: state.studentName,
      title: '${state.classSection} · Roll ${state.rollNo}',
      roleLabel: 'Student Portal',
      schoolName: state.schoolName,
      syncStatus: state.isLiveConnected ? 'Connected' : 'Local preview',
      localeCode: state.localeCode,
      offlineMode: state.offlineMode,
      onToggleOffline: ctrl.toggleOfflineMode,
      onLocaleChange: ctrl.setLocale,
      onConnectApi: () => _openSignInDialog(ctx, ctrl),
    );
  }

  Future<void> _openQuizDialog(
    BuildContext context,
    StudentController ctrl,
    StudentQuizItem quiz,
  ) async {
    int selectedAnswer = 0;
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: Text(quiz.title),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Pre-flight check: ${quiz.questionCount} questions · ${quiz.durationMinutes} min timer'),
              const SizedBox(height: 12),
              const Text('Q1. Solve: 2x + 6 = 14', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: ['x = 4', 'x = 5', 'x = 3']
                    .asMap()
                    .entries
                    .map(
                      (e) => ChoiceChip(
                        label: Text(e.value),
                        selected: selectedAnswer == e.key,
                        onSelected: (_) => setDlgState(() => selectedAnswer = e.key),
                      ),
                    )
                    .toList(growable: false),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () {
                ctrl.recordQuizAttempt(quiz.id, selectedAnswer == 0 ? 100 : 80);
                Navigator.of(ctx).pop();
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('Quiz attempt saved (${selectedAnswer == 0 ? 100 : 80}%)'),
                  ),
                );
              },
              child: const Text('Finish Attempt'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openSignInDialog(BuildContext context, StudentController ctrl) async {
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Student Portal Sign-In'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 10),
            TextField(
              controller: passCtrl,
              obscureText: true,
              decoration: const InputDecoration(labelText: 'Password'),
            ),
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
