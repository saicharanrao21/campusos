import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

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
  // Open directly onto rapid morning Attendance roll-call (Tab 2)
  int _tabIndex = 2;

  @override
  Widget build(BuildContext context) {
    final provider = teacherControllerProvider(widget.syncEngine);
    final state = ref.watch(provider);
    final ctrl = ref.read(provider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);

    return MaterialApp(
      title: 'CampusOS · Teacher',
      theme: CampusOsTheme.light(),
      locale: locale,
      supportedLocales: CampusOsStrings.supportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Builder(
        builder: (innerCtx) => Scaffold(
          appBar: AppBar(
            title: const Text('CampusOS · Teacher'),
            actions: [
              IconButton(
                tooltip: 'Language',
                onPressed: () {
                  final next = state.localeCode == 'en'
                      ? 'te'
                      : state.localeCode == 'te'
                          ? 'hi'
                          : 'en';
                  ctrl.setLocale(next);
                },
                icon: const Icon(Icons.translate_outlined),
              ),
            ],
          ),
          body: Column(
            children: [
              if (state.offlineMode)
                const CampusOsOfflineBanner(
                  message: 'Offline mode · Attendance marks queue deterministically until synced.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: CampusOsErrorPanel(
                    message: state.errorMessage!,
                  ),
                ),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                decoration: const BoxDecoration(
                  color: CampusOsColors.surface,
                  border: Border(bottom: BorderSide(color: CampusOsColors.border)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      state.sectionName,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    CampusOsOfflineIndicator(
                      state: state.queueState,
                      queuedCount: state.indicatorCount,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: state.loading
                    ? const Center(child: CircularProgressIndicator())
                    : switch (_tabIndex) {
                        0 => TeacherTodayTab(
                            state: state,
                            onJumpTab: (i) => setState(() => _tabIndex = i),
                          ),
                        1 => TeacherClassesTab(state: state),
                        2 => TeacherAttendanceTab(
                            state: state,
                            strings: strings,
                            onMarkAllPresent: () => ctrl.markAllPresent(),
                            onCycleStudent: (id) => ctrl.cycleStudentMark(id),
                            onSyncQueue: () => ctrl.syncOfflineQueue(),
                            onResolveConflicts: () => ctrl.resolveConflictKeepServer(),
                          ),
                        3 => TeacherTasksTab(
                            state: state,
                            onAddTask: ctrl.addTask,
                            onAdjustScore: ctrl.adjustStudentScore,
                            onSubmitModeration: ctrl.submitModerationGate,
                          ),
                        _ => TeacherMoreTab(
                            state: state,
                            strings: strings,
                            onLocaleChange: ctrl.setLocale,
                            onOfflineToggle: ctrl.toggleOfflineMode,
                            onOpenSignIn: () => _openSignInDialog(innerCtx, ctrl),
                          ),
                      },
              ),
            ],
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tabIndex,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.today_outlined),
                selectedIcon: const Icon(Icons.today),
                label: strings.todayLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.groups_outlined),
                selectedIcon: const Icon(Icons.groups),
                label: strings.classesLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.fact_check_outlined),
                selectedIcon: const Icon(Icons.fact_check),
                label: strings.attendanceLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.assignment_turned_in_outlined),
                selectedIcon: const Icon(Icons.assignment_turned_in),
                label: strings.tasksLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.menu_outlined),
                selectedIcon: const Icon(Icons.menu),
                label: strings.moreLabel,
              ),
            ],
          ),
        ),
      ),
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
