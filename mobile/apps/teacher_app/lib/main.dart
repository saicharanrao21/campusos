import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: TeacherApp()));
}

class TeacherApp extends StatelessWidget {
  const TeacherApp({super.key});

  @override
  Widget build(BuildContext context) {
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (context, state) => const TeacherHomeScreen(),
        ),
      ],
    );

    return MaterialApp.router(
      title: 'CampusOS Teacher',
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

class TeacherHomeScreen extends StatefulWidget {
  const TeacherHomeScreen({super.key});

  @override
  State<TeacherHomeScreen> createState() => _TeacherHomeScreenState();
}

class _TeacherHomeScreenState extends State<TeacherHomeScreen> {
  final _students = ['Aarav Rao', 'Diya Sharma', 'Kabir Reddy', 'Sana Patel'];
  final Map<String, bool> _present = {};

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(Localizations.localeOf(context));
    final queued = _present.length;

    return Scaffold(
      appBar: AppBar(
        title: const Text('CampusOS · Teacher'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: CampusOsOfflineIndicator(
              state: queued > 0
                  ? OfflineQueueVisualState.queued
                  : OfflineQueueVisualState.synced,
              queuedCount: queued,
            ),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FilledButton(
            onPressed: () {
              setState(() {
                for (final name in _students) {
                  _present[name] = true;
                }
              });
            },
            child: Text(strings.markAllPresent),
          ),
          const SizedBox(height: 12),
          for (final name in _students)
            Card(
              child: ListTile(
                title: Text(name),
                trailing: Switch(
                  value: _present[name] ?? false,
                  onChanged: (val) => setState(() => _present[name] = val),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
