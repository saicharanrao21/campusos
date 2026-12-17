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
  const ParentApp({super.key});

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
  });

  final Locale locale;
  final ValueChanged<Locale> onChangeLocale;

  @override
  State<ParentHomeScreen> createState() => _ParentHomeScreenState();
}

class _ParentHomeScreenState extends State<ParentHomeScreen> {
  int _selectedChildIndex = 0;
  static const _children = [
    (name: 'Aarav Rao', section: 'Class 6B · Karimnagar', duesPaise: 1250000),
    (name: 'Anvi Rao', section: 'Class 3A · Karimnagar', duesPaise: 0),
  ];

  @override
  Widget build(BuildContext context) {
    final strings = CampusOsStrings.of(widget.locale);
    final child = _children[_selectedChildIndex];

    return Scaffold(
      appBar: AppBar(
        title: Text('${strings.appName} · Parent'),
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
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Aarav (6B)')),
              ButtonSegment(value: 1, label: Text('Anvi (3A)')),
            ],
            selected: {_selectedChildIndex},
            onSelectionChanged: (sel) => setState(() => _selectedChildIndex = sel.first),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(child.name, style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 4),
                  Text(child.section),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(strings.feeDuesLabel),
                      CampusOsStatusBadge(
                        label: child.duesPaise > 0 ? formatInrPaise(child.duesPaise) : 'Cleared',
                        tone: child.duesPaise > 0
                            ? CampusOsBadgeTone.warning
                            : CampusOsBadgeTone.success,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
