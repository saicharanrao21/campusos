import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:campusos_offline/campusos_offline.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: DriverApp()));
}

class DriverApp extends StatefulWidget {
  const DriverApp({super.key, this.syncEngine, this.repository});

  final OfflineSyncEngine? syncEngine;
  final CampusOsMobileRepository? repository;

  @override
  State<DriverApp> createState() => _DriverAppState();
}

class _DriverAppState extends State<DriverApp> {
  Locale _locale = const Locale('en');

  late final GoRouter _router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => DriverHomeScreen(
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
      title: 'CampusOS Driver',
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

class DriverHomeScreen extends StatefulWidget {
  const DriverHomeScreen({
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
  State<DriverHomeScreen> createState() => _DriverHomeScreenState();
}

class _DriverHomeScreenState extends State<DriverHomeScreen> {
  int _tabIndex = 0;
  bool _precheckDone = false;
  bool _tripStarted = false;
  bool _sosActive = false;
  int _boardedCount = 0;
  int _gpsPingsQueued = 0;
  final Set<String> _boardedStudents = <String>{};

  static const _stopsAndPassengers = [
    (stop: 'Stop 1 · Jayanagar Circle (07:45)', studentId: 'stu-1', studentName: 'Aarav Rao', pickup: 'Priya Rao (#PG-01)'),
    (stop: 'Stop 2 · Clock Tower (07:58)', studentId: 'stu-2', studentName: 'Anvi Rao', pickup: 'Prakash Rao (#PG-02)'),
  ];

  Future<void> _sendGpsTelemetry() async {
    setState(() => _gpsPingsQueued += 1);
    if (widget.syncEngine != null) {
      await widget.syncEngine!.enqueue(
        OfflineQueueItem(
          clientOperationId: 'gps-ping-$_gpsPingsQueued',
          entityType: 'trip_gps_event',
          tenantScopeId: 'route-4',
          payload: const {'latMicrodeg': 12945000, 'lngMicrodeg': 77589000, 'speedKmh': 32},
          createdAtUtc: DateTime.now().toUtc(),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(widget.locale);

    return Scaffold(
      appBar: AppBar(
        title: Text('${strings.appName} · Driver'),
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
            Card(
              child: CheckboxListTile(
                title: Text(strings.precheckLabel),
                subtitle: const Text('Route 4 · Bus KA-01-SB-2026 · Permit Valid'),
                value: _precheckDone,
                onChanged: (val) => setState(() => _precheckDone = val ?? false),
              ),
            ),
            const SizedBox(height: 12),
            Semantics(
              button: true,
              label: strings.startTripLabel,
              child: FilledButton(
                onPressed: _precheckDone
                    ? () async {
                        if (widget.repository != null) {
                          await widget.repository!.startDriverTrip(
                            routeId: 'route-4',
                            tripDate: '2026-09-01',
                            precheckPassed: true,
                          );
                        }
                        if (mounted) setState(() => _tripStarted = true);
                      }
                    : null,
                child: Text(_tripStarted ? 'Trip In Progress · Route 4' : strings.startTripLabel),
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton(
              onPressed: _tripStarted ? _sendGpsTelemetry : null,
              child: Text('Queue GPS Telemetry Ping ($_gpsPingsQueued)'),
            ),
            const SizedBox(height: 12),
            Semantics(
              button: true,
              label: 'Trigger SOS Emergency Alert',
              child: FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: CampusOsColors.alert,
                  foregroundColor: Colors.white,
                ),
                onPressed: () => setState(() => _sosActive = !_sosActive),
                child: Text(_sosActive ? 'SOS Alert Armed (Tap to Clear)' : strings.sosAlert),
              ),
            ),
          ] else ...[
            CampusOsKpiCard(
              title: strings.boardStudentsLabel,
              value: '$_boardedCount / ${_stopsAndPassengers.length} Verified',
              semanticsLabel: '$_boardedCount of ${_stopsAndPassengers.length} students verified',
              badge: CampusOsStatusBadge(
                label: _tripStarted ? 'Route Active' : 'Start Trip First',
                tone: _tripStarted ? CampusOsBadgeTone.success : CampusOsBadgeTone.warning,
              ),
            ),
            const SizedBox(height: 12),
            for (final item in _stopsAndPassengers)
              Card(
                child: ListTile(
                  title: Text('${item.studentName} · ${item.stop}'),
                  subtitle: Text('Authorized Guardian: ${item.pickup}'),
                  trailing: FilledButton(
                    onPressed: (!_tripStarted || _boardedStudents.contains(item.studentId))
                        ? null
                        : () => setState(() {
                              _boardedStudents.add(item.studentId);
                              _boardedCount = _boardedStudents.length;
                            }),
                    child: Text(_boardedStudents.contains(item.studentId) ? 'Boarded' : 'Verify'),
                  ),
                ),
              ),
          ],
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.checklist_rtl_outlined),
            label: 'Safety & Trip',
          ),
          NavigationDestination(
            icon: const Icon(Icons.qr_code_scanner_outlined),
            label: strings.boardStudentsLabel,
          ),
        ],
      ),
    );
  }
}
