import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'schoolone_palette.dart';
import 'schoolone_widgets.dart';

@immutable
class SchoolOneNotificationItem {
  const SchoolOneNotificationItem({
    required this.id,
    required this.title,
    required this.body,
    required this.timeLabel,
    required this.icon,
    required this.unread,
    this.targetScreen,
  });

  final String id;
  final String title;
  final String body;
  final String timeLabel;
  final IconData icon;
  final bool unread;
  final String? targetScreen;

  SchoolOneNotificationItem copyWith({bool? unread}) => SchoolOneNotificationItem(
        id: id,
        title: title,
        body: body,
        timeLabel: timeLabel,
        icon: icon,
        unread: unread ?? this.unread,
        targetScreen: targetScreen,
      );
}

@immutable
class SchoolOneKbArticle {
  const SchoolOneKbArticle({
    required this.id,
    required this.category,
    required this.title,
    required this.body,
  });

  final String id;
  final String category;
  final String title;
  final String body;
}

@immutable
class SchoolOneTicketItem {
  const SchoolOneTicketItem({
    required this.id,
    required this.subject,
    required this.category,
    required this.status,
    required this.slaLabel,
  });

  final String id;
  final String subject;
  final String category;
  final String status;
  final String slaLabel;
}

class SchoolOneNotificationsView extends StatelessWidget {
  const SchoolOneNotificationsView({
    super.key,
    required this.items,
    required this.onMarkAllRead,
    required this.onTapItem,
  });

  final List<SchoolOneNotificationItem> items;
  final VoidCallback onMarkAllRead;
  final ValueChanged<SchoolOneNotificationItem> onTapItem;

  @override
  Widget build(BuildContext context) {
    final unread = items.where((i) => i.unread).length;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        if (unread > 0)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  '$unread unread alert(s)',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: SchoolOneColors.muted, fontSize: 13),
                ),
              ),
              TextButton.icon(
                onPressed: onMarkAllRead,
                icon: const Icon(Icons.done_all, size: 17),
                label: const Text('Mark all read'),
              ),
            ],
          ),
        Card(
          child: Column(
            children: items.asMap().entries.map((entry) {
              final i = entry.key;
              final n = entry.value;
              return InkWell(
                onTap: () => onTapItem(n),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  decoration: BoxDecoration(
                    color: n.unread ? const Color(0xFFF6F7FF) : null,
                    border: i == 0
                        ? null
                        : const Border(top: BorderSide(color: SchoolOneColors.line)),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: SchoolOneColors.greenSoft,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Icon(n.icon, size: 18, color: SchoolOneColors.green),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              n.title,
                              style: TextStyle(
                                fontWeight: n.unread ? FontWeight.w800 : FontWeight.w600,
                                fontSize: 13.5,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              n.body,
                              style: const TextStyle(fontSize: 12.5, color: SchoolOneColors.muted),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(n.timeLabel, style: const TextStyle(fontSize: 11, color: SchoolOneColors.muted)),
                    ],
                  ),
                ),
              );
            }).toList(growable: false),
          ),
        ),
      ],
    );
  }
}

class SchoolOneSearchView extends StatefulWidget {
  const SchoolOneSearchView({
    super.key,
    required this.initialQuery,
    required this.tiles,
    required this.events,
    required this.onSelectTile,
  });

  final String initialQuery;
  final List<SchoolOneQuickTile> tiles;
  final List<SchoolOneEventItem> events;
  final ValueChanged<SchoolOneQuickTile> onSelectTile;

  @override
  State<SchoolOneSearchView> createState() => _SchoolOneSearchViewState();
}

class _SchoolOneSearchViewState extends State<SchoolOneSearchView> {
  late final TextEditingController _ctrl = TextEditingController(text: widget.initialQuery);

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final q = _ctrl.text.trim().toLowerCase();
    final matchedTiles = widget.tiles
        .where((t) => q.isEmpty || t.label.toLowerCase().contains(q) || t.subtitle.toLowerCase().contains(q))
        .toList(growable: false);
    final matchedEvents = widget.events
        .where((e) => q.isEmpty || e.title.toLowerCase().contains(q) || e.venue.toLowerCase().contains(q))
        .toList(growable: false);

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        TextField(
          controller: _ctrl,
          onChanged: (_) => setState(() {}),
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search_rounded),
            hintText: 'Search modules, events, notices...',
          ),
        ),
        const SchoolOneSubSectionLabel('Modules'),
        if (matchedTiles.isEmpty)
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Text('No matching modules found.', style: TextStyle(color: SchoolOneColors.muted)),
            ),
          )
        else
          Card(
            child: Column(
              children: matchedTiles
                  .map(
                    (t) => ListTile(
                      leading: CircleAvatar(
                        backgroundColor: t.tone.background,
                        child: Icon(t.icon, color: t.tone.iconBg, size: 19),
                      ),
                      title: Text(t.label, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text(t.subtitle),
                      trailing: const Icon(Icons.chevron_right),
                      onTap: () => widget.onSelectTile(t),
                    ),
                  )
                  .toList(growable: false),
            ),
          ),
        if (matchedEvents.isNotEmpty) ...[
          const SchoolOneSubSectionLabel('Events'),
          Card(
            child: Column(
              children: matchedEvents
                  .map(
                    (e) => ListTile(
                      leading: const Icon(Icons.event_outlined, color: SchoolOneColors.brand),
                      title: Text(e.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('${e.monthShort} ${e.dayNumber} · ${e.timeLabel} · ${e.venue}'),
                    ),
                  )
                  .toList(growable: false),
            ),
          ),
        ],
      ],
    );
  }
}

/// Offline-safe grounded AI assistant matching SchoolOne's data-grounded rules engine.
class SchoolOneAiAssistantView extends StatefulWidget {
  const SchoolOneAiAssistantView({
    super.key,
    required this.greeting,
    required this.quickPrompts,
    required this.answerBuilder,
  });

  final String greeting;
  final List<String> quickPrompts;
  final String Function(String query) answerBuilder;

  @override
  State<SchoolOneAiAssistantView> createState() => _SchoolOneAiAssistantViewState();
}

class _SchoolOneAiAssistantViewState extends State<SchoolOneAiAssistantView> {
  final TextEditingController _input = TextEditingController();
  late final List<({bool isMe, String text})> _log = [
    (isMe: false, text: widget.greeting),
  ];

  void _ask(String query) {
    final q = query.trim();
    if (q.isEmpty) return;
    setState(() {
      _log.add((isMe: true, text: q));
      _log.add((isMe: false, text: widget.answerBuilder(q)));
      _input.clear();
    });
  }

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [Color(0xFFEEF0FF), Color(0xFFF7F0FF)]),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: SchoolOneColors.brand,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(Icons.auto_awesome, color: Colors.white),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('CampusOS AI Assistant', style: TextStyle(fontWeight: FontWeight.w800)),
                    Text(
                      'Local grounded rules engine · Never fabricates numbers',
                      style: TextStyle(fontSize: 12, color: SchoolOneColors.muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: widget.quickPrompts
                .map(
                  (p) => Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ActionChip(label: Text(p), onPressed: () => _ask(p)),
                  ),
                )
                .toList(growable: false),
          ),
        ),
        const SizedBox(height: 10),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Column(
              children: _log
                  .map((m) => SchoolOneChatBubble(text: m.text, isMe: m.isMe))
                  .toList(growable: false),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _input,
                onSubmitted: _ask,
                decoration: const InputDecoration(hintText: 'Ask the assistant...'),
              ),
            ),
            const SizedBox(width: 8),
            SizedBox(
              height: 48,
              width: 48,
              child: FilledButton(
                onPressed: () => _ask(_input.text),
                style: FilledButton.styleFrom(padding: EdgeInsets.zero),
                child: const Icon(Icons.send_rounded, size: 19),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        const SchoolOneRuleNote(
          text: 'Reads only authorized records in your current role scope (ADR-010 safe layer). Cloud LLM provider stays disabled until configured in Integrations.',
        ),
      ],
    );
  }
}

class SchoolOneKbView extends StatelessWidget {
  const SchoolOneKbView({super.key, required this.articles});
  final List<SchoolOneKbArticle> articles;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: articles
          .map(
            (a) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: const Icon(Icons.menu_book_outlined, color: SchoolOneColors.brand),
                  title: Text(a.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(a.category),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    showDialog<void>(
                      context: context,
                      builder: (ctx) => AlertDialog(
                        title: Text(a.title),
                        content: Text(a.body),
                        actions: [
                          FilledButton(
                            onPressed: () => Navigator.of(ctx).pop(),
                            child: const Text('Got it'),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ),
          )
          .toList(growable: false),
    );
  }
}

class SchoolOneTicketsView extends StatelessWidget {
  const SchoolOneTicketsView({
    super.key,
    required this.tickets,
    required this.onCreateTicket,
  });

  final List<SchoolOneTicketItem> tickets;
  final void Function(String subject, String category) onCreateTicket;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        FilledButton.icon(
          onPressed: () {
            final ctrl = TextEditingController();
            String cat = 'Technical';
            showDialog<void>(
              context: context,
              builder: (ctx) => StatefulBuilder(
                builder: (ctx, setS) => AlertDialog(
                  title: const Text('New Support Ticket'),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TextField(
                        controller: ctrl,
                        decoration: const InputDecoration(labelText: 'Issue Subject'),
                      ),
                      const SizedBox(height: 10),
                      DropdownButtonFormField<String>(
                        initialValue: cat,
                        items: const [
                          DropdownMenuItem(value: 'Technical', child: Text('Technical')),
                          DropdownMenuItem(value: 'Fees & Billing', child: Text('Fees & Billing')),
                          DropdownMenuItem(value: 'Transport', child: Text('Transport')),
                          DropdownMenuItem(value: 'Academics', child: Text('Academics')),
                        ],
                        onChanged: (v) {
                          if (v != null) setS(() => cat = v);
                        },
                      ),
                    ],
                  ),
                  actions: [
                    TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
                    FilledButton(
                      onPressed: () {
                        if (ctrl.text.trim().isNotEmpty) {
                          onCreateTicket(ctrl.text.trim(), cat);
                        }
                        Navigator.of(ctx).pop();
                      },
                      child: const Text('Submit Ticket'),
                    ),
                  ],
                ),
              ),
            );
          },
          icon: const Icon(Icons.add_circle_outline),
          label: const Text('Raise Support Ticket'),
        ),
        const SizedBox(height: 12),
        ...tickets.map(
          (t) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                title: Text('${t.id} · ${t.subject}', style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${t.category} · SLA: ${t.slaLabel}'),
                trailing: t.status == 'Resolved'
                    ? SchoolOneBadge.success(t.status)
                    : SchoolOneBadge.warning(t.status),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

@immutable
class SchoolOneDemoRole {
  const SchoolOneDemoRole({
    required this.key,
    required this.name,
    required this.title,
    required this.roleLabel,
    required this.group,
  });

  final String key;
  final String name;
  final String title;
  final String roleLabel;
  final String group;
}

/// SchoolOne-style gradient role picker login screen (with WCAG AA contrast fix!).
class SchoolOneRoleLoginScreen extends StatelessWidget {
  const SchoolOneRoleLoginScreen({
    super.key,
    required this.appTitle,
    required this.schoolName,
    required this.roles,
    required this.onPickRole,
    required this.onApiSignIn,
  });

  final String appTitle;
  final String schoolName;
  final List<SchoolOneDemoRole> roles;
  final ValueChanged<SchoolOneDemoRole> onPickRole;
  final VoidCallback onApiSignIn;

  static const bool allowDemoLoginInBuild =
      kDebugMode || bool.fromEnvironment('CAMPUSOS_ALLOW_DEMO_LOGIN', defaultValue: false);

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final visibleRoles = allowDemoLoginInBuild ? roles : const <SchoolOneDemoRole>[];
    final groups = <String>[];
    for (final r in visibleRoles) {
      if (!groups.contains(r.group)) groups.add(r.group);
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF2F3FB),
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(
            child: Container(
              padding: EdgeInsets.fromLTRB(20, topPad + 28, 20, 28),
              decoration: const BoxDecoration(
                gradient: SchoolOneColors.heroGradient,
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
              ),
              child: Column(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(18),
                      boxShadow: const [
                        BoxShadow(color: Color(0x30000000), blurRadius: 16, offset: Offset(0, 6)),
                      ],
                    ),
                    child: const Icon(Icons.school_rounded, color: SchoolOneColors.brand, size: 36),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    appTitle,
                    style: const TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 4),
                  Text(schoolName, style: TextStyle(color: Colors.white.withValues(alpha: 0.92), fontSize: 13.5)),
                  const SizedBox(height: 4),
                  Text(
                    'One record per student · ${roles.length} scoped roles · Offline-first',
                    style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 12),
                  ),
                ],
              ),
            ),
          ),
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
            sliver: SliverList.list(
              children: [
                ...groups.expand((g) {
                  final items = roles.where((r) => r.group == g).toList();
                  return [
                    SchoolOneSubSectionLabel(g),
                    ...items.map(
                      (r) => Padding(
                        padding: const EdgeInsets.only(bottom: 9),
                        child: Card(
                          child: InkWell(
                            borderRadius: BorderRadius.circular(16),
                            onTap: () => onPickRole(r),
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: Row(
                                children: [
                                  SchoolOneAvatar(name: r.name, size: 38),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(r.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5)),
                                        Text(r.title, style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12)),
                                      ],
                                    ),
                                  ),
                                  SchoolOneBadge.info(r.roleLabel),
                                  const SizedBox(width: 4),
                                  const Icon(Icons.chevron_right, color: SchoolOneColors.brand, size: 18),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ];
                }),
                const SizedBox(height: 6),
                if (allowDemoLoginInBuild)
                  OutlinedButton.icon(
                    onPressed: onApiSignIn,
                    icon: const Icon(Icons.login_rounded),
                    label: const Text('Connect Live CampusOS Server'),
                  )
                else
                  FilledButton.icon(
                    onPressed: onApiSignIn,
                    icon: const Icon(Icons.login_rounded),
                    label: const Text('Sign In to CampusOS Server'),
                  ),
                const SizedBox(height: 12),
                const SchoolOneRuleNote(
                  text: allowDemoLoginInBuild
                      ? 'Preview mode runs offline on device. Connect your live CampusOS server anytime for real PostgreSQL RLS records.'
                      : 'Demo role shortcuts are disabled in release builds. Sign in with your verified school account.',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Live-only authentication gate rendered in release builds (!kDebugMode) before
/// any school data is exposed. Never contains demo role shortcuts or mock data.
class SchoolOneReleaseAuthGate extends StatefulWidget {
  const SchoolOneReleaseAuthGate({
    super.key,
    required this.appTitle,
    required this.subtitle,
    required this.loading,
    required this.onSignIn,
    this.errorMessage,
  });

  final String appTitle;
  final String subtitle;
  final bool loading;
  final String? errorMessage;
  final Future<void> Function(String email, String password) onSignIn;

  @override
  State<SchoolOneReleaseAuthGate> createState() => _SchoolOneReleaseAuthGateState();
}

class _SchoolOneReleaseAuthGateState extends State<SchoolOneReleaseAuthGate> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _validationError;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final e = _email.text.trim();
    final p = _password.text;
    if (e.isEmpty || !e.contains('@')) {
      setState(() => _validationError = 'Enter your registered school email address.');
      return;
    }
    if (p.length < 8) {
      setState(() => _validationError = 'Enter your password (at least 8 characters).');
      return;
    }
    setState(() => _validationError = null);
    await widget.onSignIn(e, p);
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top;
    final err = _validationError ?? widget.errorMessage;
    return Scaffold(
      backgroundColor: const Color(0xFFF2F3FB),
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          Container(
            padding: EdgeInsets.fromLTRB(20, topPad + 36, 20, 32),
            decoration: const BoxDecoration(
              gradient: SchoolOneColors.heroGradient,
              borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
            ),
            child: Column(
              children: [
                Container(
                  width: 64,
                  height: 64,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: const Icon(Icons.school_rounded, color: SchoolOneColors.brand, size: 34),
                ),
                const SizedBox(height: 14),
                Text(
                  widget.appTitle,
                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 4),
                Text(
                  widget.subtitle,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70, fontSize: 13.5),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('Sign in to your school account', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    const SizedBox(height: 14),
                    TextField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: const InputDecoration(labelText: 'Email address', border: OutlineInputBorder()),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _password,
                      obscureText: true,
                      decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
                    ),
                    if (err != null) ...[
                      const SizedBox(height: 10),
                      Text(err, style: const TextStyle(color: SchoolOneColors.redText, fontSize: 13)),
                    ],
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: widget.loading ? null : _submit,
                      icon: widget.loading
                          ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Icon(Icons.login_rounded),
                      label: Text(widget.loading ? 'Signing in…' : 'Sign In'),
                    ),
                    const SizedBox(height: 12),
                    const SchoolOneRuleNote(
                      text: 'Protected by PostgreSQL RLS and encrypted device storage. Demo shortcuts are disabled in release builds.',
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

Future<void> showSchoolOneAccountSheet({
  required BuildContext context,
  required String name,
  required String title,
  required String roleLabel,
  required String schoolName,
  required String syncStatus,
  required String localeCode,
  required ValueChanged<String> onLocaleChange,
  required VoidCallback onConnectApi,
  VoidCallback? onSwitchRole,
  bool offlineMode = false,
  ValueChanged<bool>? onToggleOffline,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
    ),
    builder: (ctx) => Padding(
      padding: EdgeInsets.fromLTRB(18, 18, 18, MediaQuery.of(ctx).padding.bottom + 20),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              SchoolOneAvatar(name: name, size: 54),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    Text(title, style: const TextStyle(fontSize: 12.5, color: SchoolOneColors.muted)),
                    const SizedBox(height: 5),
                    SchoolOneBadge.info(roleLabel),
                  ],
                ),
              ),
            ],
          ),
          const Divider(height: 24),
          Text('School: $schoolName', style: const TextStyle(fontSize: 13)),
          Text('Cloud Sync: $syncStatus', style: const TextStyle(fontSize: 13, color: SchoolOneColors.muted)),
          const SizedBox(height: 12),
          const Text('Language / భాష / भाषा', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: const Text('English'),
                selected: localeCode == 'en',
                onSelected: (_) {
                  onLocaleChange('en');
                  Navigator.of(ctx).pop();
                },
              ),
              ChoiceChip(
                label: const Text('తెలుగు'),
                selected: localeCode == 'te',
                onSelected: (_) {
                  onLocaleChange('te');
                  Navigator.of(ctx).pop();
                },
              ),
              ChoiceChip(
                label: const Text('हिन्दी'),
                selected: localeCode == 'hi',
                onSelected: (_) {
                  onLocaleChange('hi');
                  Navigator.of(ctx).pop();
                },
              ),
            ],
          ),
          if (onToggleOffline != null) ...[
            const SizedBox(height: 6),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Simulate Offline Mode'),
              value: offlineMode,
              onChanged: (v) {
                onToggleOffline(v);
                Navigator.of(ctx).pop();
              },
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: () {
                    Navigator.of(ctx).pop();
                    onConnectApi();
                  },
                  icon: const Icon(Icons.cloud_sync_outlined, size: 18),
                  label: const Text('Sign In API'),
                ),
              ),
              if (onSwitchRole != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      onSwitchRole();
                    },
                    icon: const Icon(Icons.switch_account_outlined, size: 18),
                    label: const Text('Switch Role'),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    ),
  );
}
