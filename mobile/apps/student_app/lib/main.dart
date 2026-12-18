import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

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
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(studentControllerProvider);
    final ctrl = ref.read(studentControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);

    return MaterialApp(
      title: 'CampusOS · Student',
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
            title: const Text('CampusOS · Student'),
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
                  message: 'Offline mode · Viewing downloaded timetable and learning materials.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: CampusOsErrorPanel(
                    message: state.errorMessage!,
                    onRetry: ctrl.refreshFromApi,
                  ),
                ),
              Expanded(
                child: state.loading
                    ? const Center(child: CircularProgressIndicator())
                    : IndexedStack(
                        index: _tabIndex,
                        children: [
                          StudentHomeTab(
                            state: state,
                            strings: strings,
                            onJumpTab: (i) => setState(() => _tabIndex = i),
                          ),
                          StudentClassesTab(state: state),
                          StudentTasksTab(
                            state: state,
                            strings: strings,
                            onSubmitAssignment: (id) async {
                              await ctrl.submitAssignment(id);
                              if (innerCtx.mounted) {
                                ScaffoldMessenger.of(innerCtx).showSnackBar(
                                  const SnackBar(content: Text('Assignment submitted cleanly')),
                                );
                              }
                            },
                            onLaunchQuiz: (quiz) => _openQuizDialog(innerCtx, ctrl, quiz),
                          ),
                          StudentResultsTab(state: state),
                          StudentProfileTab(
                            state: state,
                            strings: strings,
                            onLocaleChange: ctrl.setLocale,
                            onOfflineToggle: ctrl.toggleOfflineMode,
                            onOpenSignIn: () => _openSignInDialog(innerCtx, ctrl),
                          ),
                        ],
                      ),
              ),
            ],
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tabIndex,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.home_outlined),
                selectedIcon: const Icon(Icons.home),
                label: strings.homeLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.class_outlined),
                selectedIcon: const Icon(Icons.class_),
                label: strings.classesLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.assignment_outlined),
                selectedIcon: const Icon(Icons.assignment),
                label: strings.tasksLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.school_outlined),
                selectedIcon: const Icon(Icons.school),
                label: strings.resultsLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.person_outline),
                selectedIcon: const Icon(Icons.person),
                label: strings.profileLabel,
              ),
            ],
          ),
        ),
      ),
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
