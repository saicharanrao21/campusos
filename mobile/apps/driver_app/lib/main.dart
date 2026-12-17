import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: DriverApp()));
}

class DriverApp extends StatelessWidget {
  const DriverApp({super.key});

  @override
  Widget build(BuildContext context) {
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (context, state) => const DriverHomeScreen(),
        ),
      ],
    );

    return MaterialApp.router(
      title: 'CampusOS Driver',
      theme: CampusOsTheme.light(),
      supportedLocales: CampusOsStrings.supportedLocales,
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routerConfig: router,
    );
  }
}

class DriverHomeScreen extends StatefulWidget {
  const DriverHomeScreen({super.key});

  @override
  State<DriverHomeScreen> createState() => _DriverHomeScreenState();
}

class _DriverHomeScreenState extends State<DriverHomeScreen> {
  bool _precheckDone = false;
  bool _sosActive = false;

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(Localizations.localeOf(context));

    return Scaffold(
      appBar: AppBar(title: const Text('CampusOS · Driver')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: CheckboxListTile(
              title: const Text('Pre-trip safety check completed'),
              subtitle: const Text('Route 4 · Karimnagar North'),
              value: _precheckDone,
              onChanged: (val) => setState(() => _precheckDone = val ?? false),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: _precheckDone ? () {} : null,
            child: const Text('Start Morning Trip'),
          ),
          const SizedBox(height: 12),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: CampusOsColors.alert,
              foregroundColor: Colors.white,
            ),
            onPressed: () => setState(() => _sosActive = !_sosActive),
            child: Text(_sosActive ? 'SOS Alert Armed (Tap to Clear)' : strings.sosAlert),
          ),
        ],
      ),
    );
  }
}
