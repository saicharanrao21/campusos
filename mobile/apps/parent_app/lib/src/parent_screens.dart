import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'parent_models.dart';

const parentQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'profile', label: 'Profile', subtitle: 'View profile', icon: Icons.person_outline, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'calendar', label: 'Events', subtitle: 'School events', icon: Icons.event_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'attendance', label: 'Attendance', subtitle: 'Daily record', icon: Icons.calendar_today_outlined, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'fees', label: 'Fees Details', subtitle: 'Payments', icon: Icons.account_balance_wallet_outlined, tone: SchoolOneTone.aqua),
  SchoolOneQuickTile(id: 'exams', label: 'Exams', subtitle: 'Datesheet', icon: Icons.menu_book_outlined, tone: SchoolOneTone.lime),
  SchoolOneQuickTile(id: 'results', label: 'Results', subtitle: 'Grade sheet', icon: Icons.workspace_premium_outlined, tone: SchoolOneTone.yellow),
  SchoolOneQuickTile(id: 'timetable', label: 'Timetable', subtitle: 'Class schedule', icon: Icons.schedule_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'homework', label: 'Assignments', subtitle: 'Tasks to do', icon: Icons.edit_note_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'transport', label: 'Transport', subtitle: 'Live bus trip', icon: Icons.directions_bus_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'notices', label: 'Notices', subtitle: 'Events & PTM', icon: Icons.campaign_outlined, tone: SchoolOneTone.purple),
  SchoolOneQuickTile(id: 'library', label: 'Library', subtitle: 'Books & dues', icon: Icons.local_library_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'canteen', label: 'Canteen', subtitle: 'Wallet & meals', icon: Icons.coffee_outlined, tone: SchoolOneTone.pink),
];

class ParentDashboardBody extends StatelessWidget {
  const ParentDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onSelectChild,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
  });

  final ParentPortalState state;
  final ValueChanged<String> onTapTile;
  final ValueChanged<String> onSelectChild;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;

  @override
  Widget build(BuildContext context) {
    final alerts = <SchoolOneAlertRowData>[];
    for (final c in state.children) {
      final overdue = state.childInvoicesOf(c.id).where((i) => !i.paid && i.overdue).toList();
      if (overdue.isNotEmpty) {
        final amt = overdue.fold<int>(0, (s, i) => s + i.amountInr);
        alerts.add(SchoolOneAlertRowData(
          icon: Icons.account_balance_wallet_outlined,
          title: '${c.name}: fee overdue',
          subtitle: '₹$amt past the due date. Clear to unblock hall ticket.',
          badgeLabel: 'Pay',
          bgColor: SchoolOneColors.redSoft,
          fgColor: SchoolOneColors.redText,
          targetId: 'fees',
        ));
      }
    }

    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 16, 14, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SchoolOneSectionHead(
            title: 'Quick Access',
            actionLabel: 'View All',
            onAction: onOpenDrawer,
          ),
          const SizedBox(height: 8),
          SchoolOneQuickGrid(
            tiles: parentQuickTiles,
            onTapTile: (t) => onTapTile(t.id),
          ),
          const SizedBox(height: 18),
          SchoolOneSectionHead(
            title: 'Upcoming Events',
            actionLabel: 'View Calendar',
            onAction: onViewAllEvents,
          ),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: onViewAllEvents),
          SchoolOneAlertCard(
            title: 'For your attention',
            alerts: alerts,
            onTapAlert: onTapTile,
          ),
          const SchoolOneSubSectionLabel('My children'),
          ...state.children.map((c) {
            final due = state.pendingDueOf(c.id);
            final selected = c.id == state.selectedChild.id;
            return Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                  side: BorderSide(
                    color: selected ? SchoolOneColors.brand : SchoolOneColors.line,
                    width: selected ? 1.6 : 1,
                  ),
                ),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () {
                    onSelectChild(c.id);
                    onTapTile('profile');
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      children: [
                        Row(
                          children: [
                            SchoolOneAvatar(name: c.name, size: 42),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(c.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                  Text('${c.gradeSection} · Roll ${c.rollNo}', style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted)),
                                ],
                              ),
                            ),
                            const Icon(Icons.chevron_right, color: SchoolOneColors.muted),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(child: _MiniStat(label: 'Attendance', value: '${c.attendancePct.toStringAsFixed(1)}%')),
                            Expanded(
                              child: _MiniStat(
                                label: 'Fees due',
                                value: due > 0 ? '₹$due' : 'Cleared',
                                color: due > 0 ? SchoolOneColors.redText : SchoolOneColors.greenText,
                              ),
                            ),
                            Expanded(child: _MiniStat(label: 'Last result', value: '${c.recentMarks.first.$2}%')),
                            Expanded(child: _MiniStat(label: 'Bus', value: c.busLabel)),
                          ],
                        ),
                        const SizedBox(height: 10),
                        SchoolOneProgressBar(value: c.attendancePct / 100),
                      ],
                    ),
                  ),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({required this.label, required this.value, this.color});
  final String label;
  final String value;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11, color: SchoolOneColors.muted)),
        Text(value, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5, color: color ?? SchoolOneColors.ink)),
      ],
    );
  }
}

class ParentChildChipBar extends StatelessWidget {
  const ParentChildChipBar({
    super.key,
    required this.children,
    required this.selectedId,
    required this.onSelect,
  });

  final List<ParentChildProfile> children;
  final String selectedId;
  final ValueChanged<String> onSelect;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: children
            .map(
              (c) => Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text('${c.name} (${c.gradeSection})'),
                  selected: c.id == selectedId,
                  onSelected: (_) => onSelect(c.id),
                ),
              ),
            )
            .toList(growable: false),
      ),
    );
  }
}

class ParentTransportScreen extends StatelessWidget {
  const ParentTransportScreen({
    super.key,
    required this.state,
    required this.onSelectChild,
  });

  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(
          children: state.children,
          selectedId: c.id,
          onSelect: onSelectChild,
        ),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${c.busLabel} · ${c.busRoute}', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                          Text('${c.name} · Driver ${c.driverName}', style: const TextStyle(fontSize: 12.5, color: SchoolOneColors.muted)),
                        ],
                      ),
                    ),
                    SchoolOneBadge.warning('On the way'),
                  ],
                ),
                const SizedBox(height: 12),
                SchoolOneBusMap(
                  busLabel: c.busLabel,
                  stops: ParentPortalState.routeStops,
                  progress: c.busProgress,
                  highlightStopId: c.busStopId,
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Your stop', style: TextStyle(fontSize: 11.5, color: SchoolOneColors.muted)),
                          Text(c.busStop, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w800)),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        const Text('Trip progress', style: TextStyle(fontSize: 11.5, color: SchoolOneColors.muted)),
                        Text('${(c.busProgress * 100).round()}%', style: const TextStyle(fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                const SchoolOneRuleNote(
                  text: 'Bus passed Rose Avenue at 07:15. Now heading to City Mall.',
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    const Text("Today's scans", style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                    SchoolOneBadge(label: 'Drop not started', bgColor: const Color(0xFFEEF1F0), fgColor: SchoolOneColors.muted),
                  ],
                ),
                const Divider(height: 20),
                const Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Morning pickup', style: TextStyle(color: SchoolOneColors.muted)),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Boarded 07:15 · Rose Avenue',
                        textAlign: TextAlign.end,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                const Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Reached school', style: TextStyle(color: SchoolOneColors.muted)),
                    Text('—', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class ParentFeesScreen extends StatelessWidget {
  const ParentFeesScreen({
    super.key,
    required this.state,
    required this.onSelectChild,
    required this.onPayInvoice,
  });

  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;
  final ValueChanged<FeeInvoice> onPayInvoice;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    final invs = state.childInvoices;
    final paid = invs.where((i) => i.paid).fold<int>(0, (s, i) => s + i.amountInr);
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(children: state.children, selectedId: c.id, onSelect: onSelectChild),
        SchoolOneStatGrid(
          items: [
            SchoolOneStatItem(
              label: 'Fees Pending',
              value: '₹${state.pendingDueInr}',
              icon: Icons.pending_actions_outlined,
              color: SchoolOneColors.amberText,
              bgColor: SchoolOneColors.amberSoft,
            ),
            SchoolOneStatItem(
              label: 'Paid (AY)',
              value: '₹$paid',
              icon: Icons.verified_outlined,
              color: SchoolOneColors.green,
              bgColor: SchoolOneColors.greenSoft,
            ),
          ],
        ),
        const SchoolOneSubSectionLabel('Invoices & QR GST Receipts'),
        ...invs.map(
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
                        Expanded(child: Text(inv.title, style: const TextStyle(fontWeight: FontWeight.w800))),
                        Text('₹${inv.amountInr}', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Expanded(child: Text('${inv.id} · ${inv.dueDate}', style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted))),
                        if (inv.paid)
                          SchoolOneBadge.success('Paid')
                        else if (inv.overdue)
                          SchoolOneBadge.danger('Overdue')
                        else
                          SchoolOneBadge.warning('Due'),
                      ],
                    ),
                    const SizedBox(height: 10),
                    if (!inv.paid)
                      SizedBox(
                        width: double.infinity,
                        child: FilledButton.icon(
                          onPressed: () => onPayInvoice(inv),
                          icon: const Icon(Icons.qr_code_2),
                          label: Text('Pay Fee Now ₹${inv.amountInr}'),
                        ),
                      )
                    else
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              'Paid (${inv.paymentMethod ?? 'UPI'}) · ${inv.receiptNumber ?? 'Verified'}',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(color: SchoolOneColors.greenText, fontWeight: FontWeight.w700, fontSize: 12.5),
                            ),
                          ),
                          IconButton(
                            tooltip: 'View QR Receipt',
                            icon: const Icon(Icons.receipt_long_outlined),
                            onPressed: () => showDialog<void>(
                              context: context,
                              builder: (ctx) => AlertDialog(
                                title: Text('GST Receipt ${inv.receiptNumber ?? inv.id}'),
                                content: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    SchoolOneQrMatrix(seed: inv.receiptNumber ?? inv.id),
                                    const SizedBox(height: 10),
                                    Text('${c.name} · ${inv.id}\n₹${inv.amountInr} settled via ${inv.paymentMethod ?? 'UPI'}'),
                                  ],
                                ),
                                actions: [
                                  FilledButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Close')),
                                ],
                              ),
                            ),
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

class ParentAttendanceScreen extends StatelessWidget {
  const ParentAttendanceScreen({
    super.key,
    required this.state,
    required this.onSelectChild,
    required this.onOpenLeaveDialog,
  });

  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;
  final VoidCallback onOpenLeaveDialog;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    final leaves = state.leaves.where((l) => l.childId == c.id).toList();
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(children: state.children, selectedId: c.id, onSelect: onSelectChild),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${c.name} · Attendance Ledger', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                const SizedBox(height: 4),
                Text('${c.attendancePct.toStringAsFixed(1)}% · ${c.todayStatus}', style: const TextStyle(color: SchoolOneColors.muted)),
                const SizedBox(height: 10),
                SchoolOneProgressBar(value: c.attendancePct / 100),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: c.attendanceDays.map((d) {
                    final (bg, fg) = switch (d.$2) {
                      'P' => (const Color(0xFFDCFCE7), const Color(0xFF15803D)),
                      'A' => (const Color(0xFFFEE2E2), const Color(0xFFB91C1C)),
                      _ => (const Color(0xFFFEF3C7), const Color(0xFF92400E)),
                    };
                    return Container(
                      width: 38,
                      padding: const EdgeInsets.symmetric(vertical: 5),
                      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
                      child: Column(
                        children: [
                          Text(d.$1, style: TextStyle(fontSize: 9.5, color: fg)),
                          Text(d.$2, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: fg)),
                        ],
                      ),
                    );
                  }).toList(growable: false),
                ),
                const SizedBox(height: 12),
                FilledButton.icon(
                  onPressed: onOpenLeaveDialog,
                  icon: const Icon(Icons.edit_calendar_outlined),
                  label: const Text('Submit Leave Request'),
                ),
              ],
            ),
          ),
        ),
        const SchoolOneSubSectionLabel('Leave History'),
        ...leaves.map(
          (l) => Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Card(
              child: ListTile(
                title: Text(l.dateRange, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(l.reason),
                trailing: SchoolOneBadge.info(l.status),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
