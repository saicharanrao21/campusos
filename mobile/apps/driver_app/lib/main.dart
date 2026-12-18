import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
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
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(driverControllerProvider);
    final ctrl = ref.read(driverControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);

    return MaterialApp(
      title: 'CampusOS · Driver',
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
            title: const Text('CampusOS · Driver'),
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
                  message: 'Dead-zone mode active · GPS pings & boarding logs queued locally.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: CampusOsErrorPanel(message: state.errorMessage!),
                ),
              Expanded(
                child: state.loading
                    ? const Center(child: CircularProgressIndicator())
                    : switch (_tabIndex) {
                        0 => DriverTripTab(
                            state: state,
                            strings: strings,
                            onTogglePrecheck: ctrl.togglePrecheck,
                            onStartTrip: ctrl.startMorningTrip,
                            onQueueGpsPing: ctrl.queueGpsTelemetryPing,
                            onToggleStop: ctrl.markStopReached,
                            onFinishReconciliation: ctrl.finishTripReconciliation,
                          ),
                        1 => DriverStudentsTab(
                            state: state,
                            onVerifyRider: (id) => ctrl.verifyRider(id),
                            onDropoffRider: (id) => ctrl.verifyRider(
                              id,
                              target: RiderBoardingState.droppedOff,
                            ),
                          ),
                        2 => DriverAlertsTab(
                            state: state,
                            onToggleSos: ctrl.toggleSosAlert,
                            onOpenIncidentDialog: () => _openIncidentDialog(innerCtx, ctrl),
                          ),
                        _ => DriverProfileTab(
                            state: state,
                            strings: strings,
                            onLocaleChange: ctrl.setLocale,
                            onToggleGps: ctrl.toggleGpsUnavailable,
                            onToggleOffline: ctrl.toggleOfflineMode,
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
                icon: const Icon(Icons.directions_bus_outlined),
                selectedIcon: const Icon(Icons.directions_bus),
                label: strings.tripLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.qr_code_scanner_outlined),
                selectedIcon: const Icon(Icons.qr_code_scanner),
                label: strings.studentsLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.checklist_rtl_outlined),
                selectedIcon: const Icon(Icons.checklist_rtl),
                label: strings.alertsLabel,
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
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Notes'),
              ),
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
