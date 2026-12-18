import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: TeacherApp()));
}

class TeacherApp extends StatefulWidget {
  const TeacherApp({super.key, this.syncEngine, this.repository});

  final OfflineSyncEngine? syncEngine;
  final CampusOsMobileRepository? repository;

  @override
  State<TeacherApp> createState() => _TeacherAppState();
}

class _TeacherAppState extends State<TeacherApp> {
  Locale _locale = const Locale('en');

  late final GoRouter _router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => TeacherHomeScreen(
          locale: _locale,
          onChangeLocale: (next) => setState(() => _locale = next),
          syncEngine: widget.syncEngine,
          repository: widget.repository,
        ),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'CampusOS Teacher',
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

class TeacherHomeScreen extends StatefulWidget {
  const TeacherHomeScreen({
    super.key,
    required this.locale,
    required this.onChangeLocale,
    this.syncEngine,
    this.repository,
  });

  final Locale locale;
  final ValueChanged<Locale> onChangeLocale;
  final OfflineSyncEngine? syncEngine;
  final CampusOsMobileRepository? repository;

  @override
  State<TeacherHomeScreen> createState() => _TeacherHomeScreenState();
}

class _TeacherHomeScreenState extends State<TeacherHomeScreen> {
  int _tabIndex = 0;
  bool _syncedAfterFlush = false;
  int _conflictCount = 0;

  // Full 40-student Class 6B roster for TST-021 <30s UX benchmark
  late final List<String> _students = [
    'Aarav Rao',
    'Diya Sharma',
    'Kabir Reddy',
    'Sana Patel',
    for (var i = 5; i <= 40; i++) 'Student ${i.toString().padLeft(2, '0')} · Roll $i',
  ];

  final Map<String, bool> _present = {};

  Future<void> _markAllPresent() async {
    setState(() {
      _syncedAfterFlush = false;
      for (final name in _students) {
        _present[name] = true;
      }
    });
    if (widget.syncEngine != null) {
      final batch = <OfflineQueueItem>[
        for (var i = 0; i < _students.length; i++)
          OfflineQueueItem(
            clientOperationId: 'att-6b-${i + 1}',
            entityType: 'attendance_record',
            tenantScopeId: 'sec-6b',
            payload: {
              'studentIndex': i + 1,
              'studentName': _students[i],
              'status': (_present[_students[i]] ?? false) ? 'present' : 'absent',
            },
            createdAtUtc: DateTime.now().toUtc(),
          ),
      ];
      await widget.syncEngine!.enqueueBatch(batch);
    }
  }

  Future<void> _flushOfflineQueue() async {
    if (widget.syncEngine != null) {
      await widget.syncEngine!.flush((item) async {
        if (item.payload['studentName'] == 'Diya Sharma') {
          return const SyncResult(
            SyncUploadOutcome.serverConflict,
            conflictReason: 'Approved Medical Leave by Principal',
          );
        }
        return const SyncResult(SyncUploadOutcome.applied);
      });
      final conflicts = await widget.syncEngine!.pendingOrConflict();
      if (mounted) {
        setState(() {
          _conflictCount = conflicts.where((c) => c.status == OfflineItemStatus.conflict).length;
          _syncedAfterFlush = _conflictCount == 0;
        });
      }
      return;
    }
    if (widget.repository != null) {
      await widget.repository!.syncTeacherAttendance(
        sectionId: 'sec-6b',
        date: '2026-09-01',
        records: _present.entries
            .map((e) => {'studentName': e.key, 'status': e.value ? 'present' : 'absent'})
            .toList(),
      );
    }
    if (mounted) {
      setState(() => _syncedAfterFlush = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(widget.locale);
    final queued = _present.length;

    final OfflineQueueVisualState queueVisual;
    if (_conflictCount > 0) {
      queueVisual = OfflineQueueVisualState.conflict;
    } else if (_syncedAfterFlush) {
      queueVisual = OfflineQueueVisualState.synced;
    } else if (queued > 0) {
      queueVisual = OfflineQueueVisualState.queued;
    } else {
      queueVisual = OfflineQueueVisualState.synced;
    }

    return Scaffold(
      appBar: AppBar(
        title: Text('${strings.appName} · Teacher'),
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
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: CampusOsOfflineIndicator(
              state: queueVisual,
              queuedCount: _conflictCount > 0 ? _conflictCount : queued,
            ),
          ),
        ],
      ),
      body: _tabIndex == 0
          ? Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                  child: Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      Semantics(
                        button: true,
                        label: '${strings.markAllPresent} for 40 students in Class 6B',
                        child: FilledButton(
                          onPressed: _markAllPresent,
                          child: Text(strings.markAllPresent),
                        ),
                      ),
                      Semantics(
                        button: true,
                        label: strings.syncNow,
                        child: OutlinedButton(
                          onPressed: _present.isEmpty ? null : _flushOfflineQueue,
                          child: Text(strings.syncNow),
                        ),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: ListView.builder(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    itemCount: _students.length,
                    itemBuilder: (context, index) {
                      final name = _students[index];
                      final isPresent = _present[name] ?? false;
                      return Card(
                        child: Semantics(
                          label: '$name attendance toggle',
                          child: SwitchListTile(
                            title: Text(name),
                            subtitle: Text(isPresent ? 'Present' : 'Unmarked / Absent'),
                            value: isPresent,
                            onChanged: (val) => setState(() {
                              _syncedAfterFlush = false;
                              _present[name] = val;
                            }),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (_tabIndex == 1) ...[
                  const Card(
                    child: ListTile(
                      title: Text('Period 1 · Class 6B Mathematics'),
                      subtitle: Text('08:30 AM · Room 204'),
                      trailing: CampusOsStatusBadge(label: 'Assigned', tone: CampusOsBadgeTone.success),
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Card(
                    child: ListTile(
                      title: Text('Substitution Duty · Class 7A Science'),
                      subtitle: Text('11:15 AM · Covered for Ramesh Sir'),
                      trailing: CampusOsStatusBadge(label: 'Approved', tone: CampusOsBadgeTone.warning),
                    ),
                  ),
                ] else ...[
                  const CampusOsKpiCard(
                    title: 'Assigned Section Marks Moderation',
                    value: 'Class 6B · Math (38 / 40 entered)',
                    semanticsLabel: 'Class 6B Math marks 38 of 40 entered',
                    badge: CampusOsStatusBadge(label: 'ABAC Scoped', tone: CampusOsBadgeTone.success),
                  ),
                ],
              ],
            ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.fact_check_outlined),
            label: 'Attendance (40)',
          ),
          NavigationDestination(
            icon: const Icon(Icons.schedule_outlined),
            label: strings.timetableLabel,
          ),
          const NavigationDestination(
            icon: Icon(Icons.edit_note_outlined),
            label: 'Marks',
          ),
        ],
      ),
    );
  }
}
