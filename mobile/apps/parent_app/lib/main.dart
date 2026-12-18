import 'package:campusos_core/campusos_core.dart';
import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: ParentApp()));
}

class ParentApp extends StatefulWidget {
  const ParentApp({super.key, this.repository});

  final CampusOsMobileRepository? repository;

  @override
  State<ParentApp> createState() => _ParentAppState();
}

class _ParentAppState extends State<ParentApp> {
  Locale _locale = const Locale('en');

  late final GoRouter _router = GoRouter(
    routes: [
      GoRoute(
        path: '/',
        builder: (context, state) => ParentHomeScreen(
          locale: _locale,
          onChangeLocale: (next) => setState(() => _locale = next),
          repository: widget.repository,
        ),
      ),
      GoRoute(
        path: '/child/:childId',
        builder: (context, state) => ParentHomeScreen(
          locale: _locale,
          onChangeLocale: (next) => setState(() => _locale = next),
          initialChildId: state.pathParameters['childId'],
          repository: widget.repository,
        ),
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'CampusOS Parent',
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

class ParentHomeScreen extends StatefulWidget {
  const ParentHomeScreen({
    super.key,
    required this.locale,
    required this.onChangeLocale,
    this.initialChildId,
    this.repository,
  });

  final Locale locale;
  final ValueChanged<Locale> onChangeLocale;
  final String? initialChildId;
  final CampusOsMobileRepository? repository;

  @override
  State<ParentHomeScreen> createState() => _ParentHomeScreenState();
}

class _ParentHomeScreenState extends State<ParentHomeScreen> {
  int _selectedChildIndex = 0;
  int _tabIndex = 0;
  bool _noticeAcked = false;

  late final List<MobileChildSummary> _children = [
    const MobileChildSummary(
      id: 'stu-aarav',
      admissionNumber: 'ADM-2026-0001',
      fullName: 'Aarav Rao',
      sectionLabel: 'Class 6B · Karimnagar',
      duesPaise: 1250000,
      attendancePercent: 96,
      busEtaMinutes: 11,
      routeName: 'Route 4 · Jayanagar Loop',
      transportConsentGranted: true,
    ),
    const MobileChildSummary(
      id: 'stu-anvi',
      admissionNumber: 'ADM-2026-0042',
      fullName: 'Anvi Rao',
      sectionLabel: 'Class 3A · Karimnagar',
      duesPaise: 0,
      attendancePercent: 98,
      busEtaMinutes: 6,
      routeName: 'Route 2 · Vidyanagar Express',
      transportConsentGranted: true,
    ),
  ];

  @override
  void initState() {
    super.initState();
    if (widget.initialChildId != null) {
      final idx = _children.indexWhere((c) => c.id == widget.initialChildId);
      if (idx >= 0) {
        _selectedChildIndex = idx;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(widget.locale);
    final child = _children[_selectedChildIndex];

    return Scaffold(
      appBar: AppBar(
        title: Text('${strings.appName} · Parent'),
        actions: [
          Semantics(
            label: 'Select preferred language',
            child: DropdownButton<String>(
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
          ),
          const SizedBox(width: 12),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Semantics(
            label: 'Switch linked child',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ChoiceChip(
                  label: const Text('Aarav (6B)'),
                  selected: _selectedChildIndex == 0,
                  onSelected: (_) => setState(() => _selectedChildIndex = 0),
                ),
                ChoiceChip(
                  label: const Text('Anvi (3A)'),
                  selected: _selectedChildIndex == 1,
                  onSelected: (_) => setState(() => _selectedChildIndex = 1),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (_tabIndex == 0) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(child.fullName, style: Theme.of(context).textTheme.titleLarge),
                    const SizedBox(height: 4),
                    Text('${child.sectionLabel} · ${child.admissionNumber}'),
                    const SizedBox(height: 12),
                    Semantics(
                      label: '${strings.feeDuesLabel}: ${formatInrPaise(child.duesPaise)}',
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(strings.feeDuesLabel),
                          CampusOsStatusBadge(
                            label: formatInrPaise(child.duesPaise),
                            tone: child.duesPaise > 0
                                ? CampusOsBadgeTone.warning
                                : CampusOsBadgeTone.success,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    CampusOsKpiCard(
                      title: 'Term Attendance',
                      value: '${child.attendancePercent}% Present',
                      semanticsLabel: 'Term attendance ${child.attendancePercent} percent present',
                      badge: const CampusOsStatusBadge(
                        label: 'On Track',
                        tone: CampusOsBadgeTone.success,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ] else if (_tabIndex == 1) ...[
            CampusOsKpiCard(
              title: strings.transportEtaLabel,
              value: '${child.busEtaMinutes} min away',
              semanticsLabel:
                  '${child.routeName}, estimated arrival ${child.busEtaMinutes} minutes',
              badge: CampusOsStatusBadge(
                label: child.routeName,
                tone: CampusOsBadgeTone.success,
              ),
            ),
            const SizedBox(height: 12),
            const Card(
              child: ListTile(
                title: Text('Authorized Pickup Handoff'),
                subtitle: Text('Primary Guardian + Verified Relative Badge #PG-04'),
                trailing: CampusOsStatusBadge(
                  label: 'Verified',
                  tone: CampusOsBadgeTone.success,
                ),
              ),
            ),
          ] else ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Parent-Teacher Circular: Term 1 Showcase',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 8),
                    FilledButton(
                      onPressed: _noticeAcked
                          ? null
                          : () async {
                              if (widget.repository != null) {
                                await widget.repository!.acknowledgeInboxMessage('msg-1');
                              }
                              if (mounted) setState(() => _noticeAcked = true);
                            },
                      child: Text(_noticeAcked ? 'Acknowledged' : strings.acknowledgeLabel),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            Card(
              child: SwitchListTile(
                title: const Text('DPDP Transport SMS & Push Consent'),
                subtitle: const Text('Purpose: Live boarding & arrival alerts'),
                value: child.transportConsentGranted,
                onChanged: (val) {
                  setState(() {
                    _children[_selectedChildIndex] =
                        child.copyWith(transportConsentGranted: val);
                  });
                },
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
            icon: Icon(Icons.home_outlined),
            label: 'Overview',
          ),
          NavigationDestination(
            icon: const Icon(Icons.directions_bus_outlined),
            label: strings.transportEtaLabel,
          ),
          const NavigationDestination(
            icon: Icon(Icons.notifications_outlined),
            label: 'Consents',
          ),
        ],
      ),
    );
  }
}
