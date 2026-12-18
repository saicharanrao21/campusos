import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'src/parent_models.dart';
import 'src/parent_screens.dart';

void main() {
  runApp(const ProviderScope(child: ParentApp()));
}

class ParentApp extends ConsumerStatefulWidget {
  const ParentApp({super.key});

  @override
  ConsumerState<ParentApp> createState() => _ParentAppState();
}

class _ParentAppState extends ConsumerState<ParentApp> {
  int _tabIndex = 0;

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(parentControllerProvider);
    final ctrl = ref.read(parentControllerProvider.notifier);
    final locale = Locale(state.localeCode);
    final strings = CampusOsStrings.of(locale);

    return MaterialApp(
      title: 'CampusOS · Parent',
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
            title: Text('CampusOS · ${strings.homeLabel}'),
            actions: [
              IconButton(
                tooltip: strings.messagesLabel,
                onPressed: () => setState(() => _tabIndex = 2),
                icon: Badge(
                  isLabelVisible: state.unacknowledgedCount > 0,
                  label: Text('${state.unacknowledgedCount}'),
                  child: const Icon(Icons.notifications_outlined),
                ),
              ),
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
                  message: 'Offline mode active · Leave & service requests will queue locally.',
                ),
              if (state.errorMessage != null)
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: CampusOsErrorPanel(
                    message: state.errorMessage!,
                    onRetry: ctrl.refreshFromApi,
                  ),
                ),
              if (_tabIndex != 4)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  decoration: const BoxDecoration(
                    color: CampusOsColors.surface,
                    border: Border(bottom: BorderSide(color: CampusOsColors.border)),
                  ),
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        const Text(
                          'Child: ',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 13,
                            color: CampusOsColors.textSecondary,
                          ),
                        ),
                        const SizedBox(width: 6),
                        ...state.children.map(
                          (c) => Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: Semantics(
                              selected: c.id == state.selectedChild.id,
                              button: true,
                              child: ChoiceChip(
                                label: Text('${c.name} (${c.gradeSection})'),
                                selected: c.id == state.selectedChild.id,
                                onSelected: (_) => ctrl.selectChild(c.id),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              Expanded(
                child: state.loading
                    ? const Center(child: CircularProgressIndicator())
                    : IndexedStack(
                        index: _tabIndex,
                        children: [
                          ParentHomeTab(
                            state: state,
                            strings: strings,
                            onJumpTab: (i) => setState(() => _tabIndex = i),
                            onOpenLeaveDialog: () => _showLeaveDialog(innerCtx, ctrl),
                            onPayInvoice: (inv) => _showPaySheet(innerCtx, ctrl, inv),
                          ),
                          ParentChildrenTab(
                            state: state,
                            strings: strings,
                            onToggleHomework: ctrl.toggleHomework,
                            onOpenLeaveDialog: () => _showLeaveDialog(innerCtx, ctrl),
                          ),
                          ParentMessagesTab(
                            messages: state.messages,
                            strings: strings,
                            onAcknowledge: (id) async {
                              await ctrl.acknowledgeMessage(id);
                              if (innerCtx.mounted) {
                                ScaffoldMessenger.of(innerCtx).showSnackBar(
                                  const SnackBar(content: Text('Circular acknowledged')),
                                );
                              }
                            },
                          ),
                          ParentPaymentsTab(
                            state: state,
                            strings: strings,
                            onPayInvoice: (inv) => _showPaySheet(innerCtx, ctrl, inv),
                          ),
                          ParentMoreTab(
                            state: state,
                            strings: strings,
                            onToggleConsent: ctrl.toggleConsent,
                            onLocaleChange: ctrl.setLocale,
                            onOfflineToggle: ctrl.toggleOfflineMode,
                            onOpenServiceDialog: () => _showServiceDialog(innerCtx, ctrl),
                            onOpenSignInDialog: () => _showSignInDialog(innerCtx, ctrl),
                          ),
                        ],
                      ),
              ),
            ],
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tabIndex,
            onDestinationSelected: (i) => setState(() => _tabIndex = i),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.home_outlined),
                selectedIcon: const Icon(Icons.home),
                label: strings.homeLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.family_restroom_outlined),
                selectedIcon: const Icon(Icons.family_restroom),
                label: strings.childrenLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.chat_bubble_outline),
                selectedIcon: const Icon(Icons.chat_bubble),
                label: strings.messagesLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.payments_outlined),
                selectedIcon: const Icon(Icons.payments),
                label: strings.paymentsLabel,
              ),
              NavigationDestination(
                icon: const Icon(Icons.menu_outlined),
                selectedIcon: const Icon(Icons.menu),
                label: strings.moreLabel,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showPaySheet(BuildContext context, ParentController ctrl, FeeInvoice inv) async {
    String method = 'UPI';
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Pay ${inv.title}', style: Theme.of(ctx).textTheme.titleLarge),
              const SizedBox(height: 6),
              Text('${inv.id} · Amount: ₹${inv.amountInr}'),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: ['UPI', 'RuPay / Card', 'NetBanking']
                    .map(
                      (m) => ChoiceChip(
                        label: Text(m),
                        selected: method == m,
                        onSelected: (_) => setSheetState(() => method = m),
                      ),
                    )
                    .toList(growable: false),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: () {
                    ctrl.payInvoice(inv.id, method: method);
                    Navigator.of(ctx).pop();
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Payment confirmed via $method · Receipt ready')),
                    );
                  },
                  icon: const Icon(Icons.check_circle_outline),
                  label: Text('Confirm ₹${inv.amountInr} Payment'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _showLeaveDialog(BuildContext context, ParentController ctrl) async {
    final dateCtrl = TextEditingController(text: '20 Dec 2026');
    final reasonCtrl = TextEditingController(text: 'Medical appointment');
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Submit Leave Request'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: dateCtrl,
              decoration: const InputDecoration(labelText: 'Date / Duration'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: reasonCtrl,
              decoration: const InputDecoration(labelText: 'Reason'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              ctrl.submitLeave(dateCtrl.text, reasonCtrl.text);
              Navigator.of(ctx).pop();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Leave request logged')),
              );
            },
            child: const Text('Submit Leave'),
          ),
        ],
      ),
    );
  }

  Future<void> _showServiceDialog(BuildContext context, ParentController ctrl) async {
    String selectedType = 'Bonafide Certificate';
    final notesCtrl = TextEditingController(text: 'For scholarship verification');
    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDlgState) => AlertDialog(
          title: const Text('New Family Service Request'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: selectedType,
                items: const [
                  DropdownMenuItem(value: 'Bonafide Certificate', child: Text('Bonafide Certificate')),
                  DropdownMenuItem(value: 'Parent Gate Pass', child: Text('Parent Gate Pass')),
                  DropdownMenuItem(value: 'Transport Route Change', child: Text('Transport Route Change')),
                ],
                onChanged: (v) {
                  if (v != null) setDlgState(() => selectedType = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: notesCtrl,
                decoration: const InputDecoration(labelText: 'Request Notes'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Cancel')),
            FilledButton(
              onPressed: () {
                ctrl.submitServiceRequest(selectedType, notesCtrl.text);
                Navigator.of(ctx).pop();
              },
              child: const Text('Submit Request'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showSignInDialog(BuildContext context, ParentController ctrl) async {
    final emailCtrl = TextEditingController();
    final passCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign in to CampusOS API'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: emailCtrl,
              decoration: const InputDecoration(labelText: 'Parent Email'),
            ),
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
