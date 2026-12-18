import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: StudentApp()));
}

class StudentApp extends StatefulWidget {
  const StudentApp({super.key, this.repository});

  final CampusOsMobileRepository? repository;

  @override
  State<StudentApp> createState() => _StudentAppState();
}

class _StudentAppState extends State<StudentApp> {
  Locale _locale = const Locale('en');

  late final GoRouter _router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => StudentHomeScreen(
          locale: _locale,
          onChangeLocale: (next) => setState(() => _locale = next),
          repository: widget.repository,
        ),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'CampusOS Student',
      theme: CampusOsTheme.light(),
      locale: _locale,
      supportedLocales: CampusOsStrings.supportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routerConfig: _router,
    );
  }
}

class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen({
    super.key,
    required this.locale,
    required this.onChangeLocale,
    this.repository,
  });

  final Locale locale;
  final ValueChanged<Locale> onChangeLocale;
  final CampusOsMobileRepository? repository;

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  int _tabIndex = 0;

  final List<MobileAssignmentSummary> _assignments = [
    const MobileAssignmentSummary(
      id: 'asg-1',
      title: 'Pending Assignment: Science Lab Journal',
      subjectName: 'Integrated Science',
      dueLabel: 'Due Friday',
      isWindowLocked: false,
      submitted: false,
    ),
    const MobileAssignmentSummary(
      id: 'asg-2',
      title: 'Closed Quiz: Kinematics Unit Test',
      subjectName: 'Physics',
      dueLabel: 'Closed Yesterday',
      isWindowLocked: true,
      submitted: false,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(widget.locale);

    return Scaffold(
      appBar: AppBar(
        title: Text('${strings.appName} · Student'),
        actions: [
          DropdownButton<String>(
            value: widget.locale.languageCode,
            underline: const SizedBox.shrink(),
            onChanged: (val) {
              if (val != null) widget.onChangeLocale(Locale(val));
            },
            items: const [
              DropdownMenuItem(value: 'en', child: Text('EN')),
              DropdownMenuItem(value: 'te', child: Text('తె')),
              DropdownMenuItem(value: 'hi', child: Text('हि')),
            ],
          ),
          const SizedBox(width: 12),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_tabIndex == 0) ...[
            const Card(
              child: ListTile(
                title: Text("Today's Timetable · Class 6B"),
                subtitle: Text('Period 1: Mathematics · Room 204'),
                trailing: CampusOsStatusBadge(label: 'Active', tone: CampusOsBadgeTone.success),
              ),
            ),
            const SizedBox(height: 12),
            const Card(
              child: ListTile(
                title: Text('Period 2: Physics Lab'),
                subtitle: Text('10:00 AM · Safety Checklist Cleared'),
                trailing: CampusOsStatusBadge(label: 'Next', tone: CampusOsBadgeTone.neutral),
              ),
            ),
          ] else if (_tabIndex == 1) ...[
            for (var i = 0; i < _assignments.length; i++)
              Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              _assignments[i].title,
                              style: const TextStyle(fontWeight: FontWeight.w700),
                            ),
                          ),
                          CampusOsStatusBadge(
                            label: _assignments[i].isWindowLocked
                                ? strings.windowLockedLabel
                                : (_assignments[i].submitted ? 'Submitted' : 'Due Soon'),
                            tone: _assignments[i].isWindowLocked
                                ? CampusOsBadgeTone.danger
                                : (_assignments[i].submitted
                                    ? CampusOsBadgeTone.success
                                    : CampusOsBadgeTone.warning),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text('${_assignments[i].subjectName} · ${_assignments[i].dueLabel}'),
                      const SizedBox(height: 10),
                      Semantics(
                        button: true,
                        label: '${strings.submitWorkLabel} ${_assignments[i].title}',
                        child: FilledButton(
                          onPressed: (_assignments[i].isWindowLocked || _assignments[i].submitted)
                              ? null
                              : () async {
                                  if (widget.repository != null) {
                                    await widget.repository!.submitAssignment(
                                      assignmentId: _assignments[i].id,
                                      studentId: 'stu-self',
                                      contentText: 'Completed mobile submission',
                                    );
                                  }
                                  if (mounted) {
                                    setState(() {
                                      _assignments[i] =
                                          _assignments[i].copyWith(submitted: true);
                                    });
                                  }
                                },
                          child: Text(
                            _assignments[i].isWindowLocked
                                ? strings.windowLockedLabel
                                : (_assignments[i].submitted
                                    ? 'Submitted'
                                    : strings.submitWorkLabel),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ] else ...[
            const CampusOsKpiCard(
              title: 'Term 1 Overall & NEP 2020 HPC',
              value: '91.5% · Distinction',
              semanticsLabel: 'Term 1 overall 91.5 percent Distinction',
              badge: CampusOsStatusBadge(label: 'Published', tone: CampusOsBadgeTone.success),
            ),
            const SizedBox(height: 12),
            const Card(
              child: ListTile(
                title: Text('Library Copy Issued'),
                subtitle: Text('NCERT Physics Exemplar · Barcode LIB-001'),
                trailing: CampusOsStatusBadge(label: 'Due 20 Sep', tone: CampusOsBadgeTone.neutral),
              ),
            ),
          ],
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.schedule_outlined),
            label: strings.timetableLabel,
          ),
          NavigationDestination(
            icon: const Icon(Icons.assignment_outlined),
            label: strings.homeworkLabel,
          ),
          NavigationDestination(
            icon: const Icon(Icons.school_outlined),
            label: strings.resultsLabel,
          ),
        ],
      ),
    );
  }
}
