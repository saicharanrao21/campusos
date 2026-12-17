import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

void main() {
  runApp(const ProviderScope(child: StudentApp()));
}

class StudentApp extends StatelessWidget {
  const StudentApp({super.key});

  @override
  Widget build(BuildContext context) {
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (context, state) => const StudentHomeScreen(),
        ),
      ],
    );

    return MaterialApp.router(
      title: 'CampusOS Student',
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

class StudentHomeScreen extends StatelessWidget {
  const StudentHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('CampusOS · Student')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: const [
          Card(
            child: ListTile(
              title: Text('Today\'s Timetable · Class 6B'),
              subtitle: Text('Period 1: Mathematics · Room 204'),
              trailing: CampusOsStatusBadge(label: 'Active', tone: CampusOsBadgeTone.success),
            ),
          ),
          SizedBox(height: 12),
          Card(
            child: ListTile(
              title: Text('Pending Assignment'),
              subtitle: Text('Science Lab Journal · Due Friday'),
              trailing: CampusOsStatusBadge(label: 'Due Soon', tone: CampusOsBadgeTone.warning),
            ),
          ),
        ],
      ),
    );
  }
}
