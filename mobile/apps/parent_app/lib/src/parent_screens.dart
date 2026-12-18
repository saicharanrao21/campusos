import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'parent_models.dart';

class ParentHomeTab extends StatelessWidget {
  const ParentHomeTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onJumpTab,
    required this.onOpenLeaveDialog,
    required this.onPayInvoice,
  });

  final ParentPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<int> onJumpTab;
  final VoidCallback onOpenLeaveDialog;
  final ValueChanged<FeeInvoice> onPayInvoice;

  @override
  Widget build(BuildContext context) {
    final child = state.selectedChild;
    final pendingInv = state.childInvoices.where((i) => !i.paid).toList();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        CampusOsHeroCard(
          title: 'Good morning, Rao Family',
          subtitle: '${child.name} · ${child.gradeSection} · ${child.admissionNo}',
          trailingChip: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.16),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  '${child.attendancePct.toStringAsFixed(1)}%',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                    fontSize: 18,
                  ),
                ),
                const Text(
                  'Attendance',
                  style: TextStyle(color: Colors.white70, fontSize: 11),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: CampusOsKpiCard(
                title: 'Today Status',
                value: child.todayStatus.split('·').first.trim(),
                semanticsLabel: 'Today attendance ${child.todayStatus}',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CampusOsKpiCard(
                title: strings.feeDuesLabel,
                value: state.pendingDueInr > 0 ? '₹${state.pendingDueInr}' : 'Cleared',
                semanticsLabel: 'Pending fee balance ${state.pendingDueInr} rupees',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CampusOsKpiCard(
                title: strings.transportEtaLabel,
                value: '${child.busEtaMinutes} min',
                semanticsLabel: 'Bus ETA ${child.busEtaMinutes} minutes',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        const CampusOsSectionHeader(title: 'Quick Actions'),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ActionChip(
              avatar: const Icon(Icons.payment_outlined, size: 18),
              label: Text(strings.payNowLabel),
              onPressed: () => onJumpTab(3),
            ),
            ActionChip(
              avatar: const Icon(Icons.event_note_outlined, size: 18),
              label: const Text('Apply Leave'),
              onPressed: onOpenLeaveDialog,
            ),
            ActionChip(
              avatar: const Icon(Icons.directions_bus_outlined, size: 18),
              label: const Text('Track Bus'),
              onPressed: () => onJumpTab(4),
            ),
            ActionChip(
              avatar: const Icon(Icons.mark_chat_unread_outlined, size: 18),
              label: Text('${strings.messagesLabel} (${state.unacknowledgedCount})'),
              onPressed: () => onJumpTab(2),
            ),
          ],
        ),
        const SizedBox(height: 18),
        if (pendingInv.isNotEmpty) ...[
          CampusOsSectionHeader(
            title: 'Pending Fee Invoice',
            trailing: TextButton(
              onPressed: () => onJumpTab(3),
              child: const Text('All Fees'),
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          pendingInv.first.title,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                      Text(
                        '₹${pendingInv.first.amountInr}',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: CampusOsColors.brand700,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${pendingInv.first.id} · ${pendingInv.first.dueDate}',
                    style: Theme.of(context)
                        .textTheme
                        .bodyMedium
                        ?.copyWith(color: CampusOsColors.textSecondary),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: Semantics(
                      button: true,
                      label: 'Pay pending fee invoice for ${child.name}',
                      child: FilledButton.icon(
                        onPressed: () => onPayInvoice(pendingInv.first),
                        icon: const Icon(Icons.lock_outline),
                        label: Text('${strings.payNowLabel} · ₹${pendingInv.first.amountInr}'),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
        ],
        CampusOsSectionHeader(
          title: strings.timetableLabel,
          trailing: TextButton(
            onPressed: () => onJumpTab(1),
            child: Text(strings.homeworkLabel),
          ),
        ),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              children: child.timetable
                  .map(
                    (slot) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 104,
                            child: Text(
                              slot.$1,
                              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                            ),
                          ),
                          Expanded(
                            child: Text('${slot.$2} · ${slot.$3}'),
                          ),
                        ],
                      ),
                    ),
                  )
                  .toList(growable: false),
            ),
          ),
        ),
        const SizedBox(height: 16),
        CampusOsSectionHeader(
          title: 'Recent School Notices',
          trailing: TextButton(
            onPressed: () => onJumpTab(2),
            child: Text(strings.messagesLabel),
          ),
        ),
        const SizedBox(height: 8),
        ...state.messages.take(2).map(
              (m) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            CampusOsStatusBadge(label: m.category, tone: CampusOsBadgeTone.neutral),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                m.title,
                                style: const TextStyle(fontWeight: FontWeight.w700),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(m.body),
                      ],
                    ),
                  ),
                ),
              ),
            ),
      ],
    );
  }
}

class ParentChildrenTab extends StatefulWidget {
  const ParentChildrenTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onToggleHomework,
    required this.onOpenLeaveDialog,
  });

  final ParentPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<String> onToggleHomework;
  final VoidCallback onOpenLeaveDialog;

  @override
  State<ParentChildrenTab> createState() => _ParentChildrenTabState();
}

class _ParentChildrenTabState extends State<ParentChildrenTab> {
  int _segment = 0;

  @override
  Widget build(BuildContext context) {
    final child = widget.state.selectedChild;
    final childLeaves = widget.state.leaves
        .where((l) => l.childId == child.id)
        .toList(growable: false);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SegmentedButton<int>(
          segments: [
            ButtonSegment(value: 0, label: Text(widget.strings.attendanceLabel)),
            ButtonSegment(value: 1, label: Text(widget.strings.resultsLabel)),
            ButtonSegment(value: 2, label: Text(widget.strings.homeworkLabel)),
          ],
          selected: {_segment},
          onSelectionChanged: (val) => setState(() => _segment = val.first),
        ),
        const SizedBox(height: 16),
        if (_segment == 0) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${child.name} · Attendance Ledger',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 6),
                  Text('Overall Rate: ${child.attendancePct.toStringAsFixed(1)}% · ${child.todayStatus}'),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: child.attendanceDays
                        .map(
                          (d) => CampusOsStatusBadge(
                            label: '${d.$1}: ${d.$2}',
                            tone: d.$2.startsWith('Present')
                                ? CampusOsBadgeTone.success
                                : CampusOsBadgeTone.warning,
                          ),
                        )
                        .toList(growable: false),
                  ),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    onPressed: widget.onOpenLeaveDialog,
                    icon: const Icon(Icons.edit_calendar_outlined),
                    label: const Text('Submit Leave Request'),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          const CampusOsSectionHeader(title: 'Leave History'),
          const SizedBox(height: 8),
          if (childLeaves.isEmpty)
            const CampusOsEmptyState(
              title: 'No leave requests submitted',
              description: 'Any leave requests submitted for this student appear here.',
            )
          else
            ...childLeaves.map(
              (l) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(l.dateRange, style: const TextStyle(fontWeight: FontWeight.w700)),
                              Text(l.reason),
                            ],
                          ),
                        ),
                        CampusOsStatusBadge(label: l.status, tone: CampusOsBadgeTone.neutral),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
        if (_segment == 1) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Published Results & NEP 2020 Holistic Progress',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  const SizedBox(height: 10),
                  ...child.recentMarks.map(
                    (m) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child: Text(m.$1)),
                          Text(
                            '${m.$2}/${m.$3} (${m.$4})',
                            style: const TextStyle(fontWeight: FontWeight.w700),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const Divider(),
                  const Text(
                    'Teacher Remarks: Consistently curious in STEM inquiry & team labs.',
                    style: TextStyle(fontStyle: FontStyle.italic),
                  ),
                ],
              ),
            ),
          ),
        ],
        if (_segment == 2) ...[
          const CampusOsSectionHeader(title: 'Assigned Homework & Class Schedule'),
          const SizedBox(height: 8),
          ...child.homework.map(
            (hw) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: CheckboxListTile(
                  value: hw.completed,
                  onChanged: (_) => widget.onToggleHomework(hw.id),
                  title: Text(hw.title),
                  subtitle: Text('${hw.subject} · Due ${hw.dueDate}'),
                  controlAffinity: ListTileControlAffinity.leading,
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class ParentMessagesTab extends StatefulWidget {
  const ParentMessagesTab({
    super.key,
    required this.messages,
    required this.strings,
    required this.onAcknowledge,
  });

  final List<CircularMessage> messages;
  final CampusOsStrings strings;
  final ValueChanged<String> onAcknowledge;

  @override
  State<ParentMessagesTab> createState() => _ParentMessagesTabState();
}

class _ParentMessagesTabState extends State<ParentMessagesTab> {
  String _filter = 'All';

  @override
  Widget build(BuildContext context) {
    final categories = ['All', 'Unread', 'Academics', 'Transport', 'Finance'];
    final filtered = widget.messages.where((m) {
      if (_filter == 'All') return true;
      if (_filter == 'Unread') return !m.acknowledged;
      return m.category == _filter;
    }).toList(growable: false);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: categories
                .map(
                  (c) => Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(c),
                      selected: _filter == c,
                      onSelected: (_) => setState(() => _filter = c),
                    ),
                  ),
                )
                .toList(growable: false),
          ),
        ),
        const SizedBox(height: 14),
        if (filtered.isEmpty)
          const CampusOsEmptyState(
            title: 'No circulars in this filter',
            description: 'Switch filter tabs to view school communications.',
          )
        else
          ...filtered.map(
            (m) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          CampusOsStatusBadge(label: m.category, tone: CampusOsBadgeTone.neutral),
                          Text(
                            m.sentAt,
                            style: const TextStyle(color: CampusOsColors.textSecondary, fontSize: 12),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(m.title, style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 4),
                      Text(m.body),
                      const SizedBox(height: 10),
                      if (!m.acknowledged)
                        OutlinedButton.icon(
                          onPressed: () => widget.onAcknowledge(m.id),
                          icon: const Icon(Icons.check_circle_outline),
                          label: Text(widget.strings.acknowledgeLabel),
                        )
                      else
                        const Row(
                          children: [
                            Icon(Icons.verified_outlined, size: 18, color: CampusOsColors.success),
                            SizedBox(width: 6),
                            Text(
                              'Acknowledged',
                              style: TextStyle(color: CampusOsColors.successText, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class ParentPaymentsTab extends StatelessWidget {
  const ParentPaymentsTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onPayInvoice,
  });

  final ParentPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<FeeInvoice> onPayInvoice;

  @override
  Widget build(BuildContext context) {
    final child = state.selectedChild;
    final invoices = state.childInvoices;
    final paidTotal = invoices.where((i) => i.paid).fold<int>(0, (s, i) => s + i.amountInr);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Row(
          children: [
            Expanded(
              child: CampusOsKpiCard(
                title: 'Due (${child.name.split(' ').first})',
                value: '₹${state.pendingDueInr}',
                semanticsLabel: 'Pending due ₹${state.pendingDueInr}',
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: CampusOsKpiCard(
                title: 'Paid (AY)',
                value: '₹$paidTotal',
                semanticsLabel: 'Paid academic year total ₹$paidTotal',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        const CampusOsSectionHeader(title: 'Fee Invoices & Instant Receipts'),
        const SizedBox(height: 8),
        ...invoices.map(
          (inv) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(inv.title, style: Theme.of(context).textTheme.titleMedium),
                        ),
                        Text(
                          '₹${inv.amountInr}',
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text('${inv.id} · ${inv.dueDate}'),
                    const SizedBox(height: 10),
                    if (!inv.paid)
                      FilledButton.icon(
                        onPressed: () => onPayInvoice(inv),
                        icon: const Icon(Icons.qr_code_2),
                        label: Text('${strings.payNowLabel} ₹${inv.amountInr}'),
                      )
                    else
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Paid (${inv.paymentMethod ?? 'UPI'}) · ${inv.receiptNumber ?? 'Verified'}',
                            style: const TextStyle(
                              color: CampusOsColors.successText,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          IconButton(
                            tooltip: 'View Receipt Summary',
                            onPressed: () {
                              showDialog<void>(
                                context: context,
                                builder: (ctx) => AlertDialog(
                                  title: Text('Receipt ${inv.receiptNumber ?? inv.id}'),
                                  content: Text(
                                    'Student: ${child.name}\nInvoice: ${inv.id}\nAmount: ₹${inv.amountInr}\nMethod: ${inv.paymentMethod ?? 'UPI'}\nStatus: Settled (GST Ledger)',
                                  ),
                                  actions: [
                                    TextButton(
                                      onPressed: () => Navigator.of(ctx).pop(),
                                      child: const Text('Close'),
                                    ),
                                  ],
                                ),
                              );
                            },
                            icon: const Icon(Icons.receipt_long_outlined),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class ParentMoreTab extends StatelessWidget {
  const ParentMoreTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onToggleConsent,
    required this.onLocaleChange,
    required this.onOfflineToggle,
    required this.onOpenServiceDialog,
    required this.onOpenSignInDialog,
  });

  final ParentPortalState state;
  final CampusOsStrings strings;
  final void Function(String key, bool value) onToggleConsent;
  final ValueChanged<String> onLocaleChange;
  final ValueChanged<bool> onOfflineToggle;
  final VoidCallback onOpenServiceDialog;
  final VoidCallback onOpenSignInDialog;

  @override
  Widget build(BuildContext context) {
    final child = state.selectedChild;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Live Backend Connection', style: Theme.of(context).textTheme.titleMedium),
                    CampusOsStatusBadge(
                      label: state.isLiveConnected ? 'Live API' : 'Preview Mode',
                      tone: state.isLiveConnected ? CampusOsBadgeTone.success : CampusOsBadgeTone.neutral,
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  state.isLiveConnected
                      ? 'Connected as ${state.connectedEmail}'
                      : 'Sign in with a verified CampusOS guardian account to fetch live school records.',
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: onOpenSignInDialog,
                  icon: const Icon(Icons.login_outlined),
                  label: Text(strings.signInLabel),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Transport & Bus Tracking', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 6),
                Text('${child.busRoute} · Stop: ${child.busStop}'),
                Text('Live ETA: ${child.busEtaMinutes} minutes · Driver verified'),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Service Requests & Certificates', style: Theme.of(context).textTheme.titleMedium),
                    TextButton(
                      onPressed: onOpenServiceDialog,
                      child: const Text('New Request'),
                    ),
                  ],
                ),
                ...state.serviceRequests.map(
                  (r) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(r.type),
                    subtitle: Text(r.notes),
                    trailing: CampusOsStatusBadge(label: r.status, tone: CampusOsBadgeTone.success),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('DPDP Privacy & Consent Controls', style: Theme.of(context).textTheme.titleMedium),
                SwitchListTile(
                  title: const Text('Transport SMS & Pickup Alerts'),
                  value: state.consents['transport_sms'] ?? true,
                  onChanged: (v) => onToggleConsent('transport_sms', v),
                ),
                SwitchListTile(
                  title: const Text('WhatsApp Circular Delivery'),
                  value: state.consents['whatsapp_alerts'] ?? true,
                  onChanged: (v) => onToggleConsent('whatsapp_alerts', v),
                ),
                SwitchListTile(
                  title: const Text('School Yearbook & Event Photos'),
                  value: state.consents['yearbook_photos'] ?? false,
                  onChanged: (v) => onToggleConsent('yearbook_photos', v),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Language / భాష / भाषा', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('English'),
                      selected: state.localeCode == 'en',
                      onSelected: (_) => onLocaleChange('en'),
                    ),
                    ChoiceChip(
                      label: const Text('తెలుగు'),
                      selected: state.localeCode == 'te',
                      onSelected: (_) => onLocaleChange('te'),
                    ),
                    ChoiceChip(
                      label: const Text('हिन्दी'),
                      selected: state.localeCode == 'hi',
                      onSelected: (_) => onLocaleChange('hi'),
                    ),
                  ],
                ),
                const Divider(),
                SwitchListTile(
                  title: const Text('Simulate Offline Mode'),
                  subtitle: const Text('Verifies queued leave/request handling'),
                  value: state.offlineMode,
                  onChanged: onOfflineToggle,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
