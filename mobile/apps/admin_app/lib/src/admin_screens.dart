import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'admin_models.dart';

class AdminDashboardBody extends StatelessWidget {
  const AdminDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
    required this.onSwitchRole,
  });

  final AdminPortalState state;
  final ValueChanged<String> onTapTile;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;
  final VoidCallback onSwitchRole;

  @override
  Widget build(BuildContext context) {
    final tiles = tilesForAdminRole(state.activeRole.key);
    final alerts = <SchoolOneAlertRowData>[
      SchoolOneAlertRowData(
        icon: Icons.workspace_premium_outlined,
        title: state.examsPublished ? 'Term 2 results published' : 'Exam publish gate awaiting approval',
        subtitle: state.examsPublished ? 'Visible to Parents & Students.' : 'Class 6B Mathematics moderation complete.',
        badgeLabel: state.examsPublished ? 'Done' : 'Open',
        bgColor: state.examsPublished ? SchoolOneColors.greenSoft : SchoolOneColors.amberSoft,
        fgColor: state.examsPublished ? SchoolOneColors.greenText : SchoolOneColors.amberText,
        targetId: 'exams',
      ),
      SchoolOneAlertRowData(
        icon: Icons.account_balance_wallet_outlined,
        title: '3 fee waiver requests pending',
        subtitle: 'Sibling & merit concessions require sign-off.',
        badgeLabel: 'Review',
        bgColor: SchoolOneColors.redSoft,
        fgColor: SchoolOneColors.redText,
        targetId: 'fees',
      ),
    ];

    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Card(
            child: ListTile(
              leading: SchoolOneAvatar(name: state.activeRole.name, size: 38),
              title: Text('Active Role: ${state.activeRole.roleLabel}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13.5)),
              subtitle: Text(state.activeRole.title, style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted)),
              trailing: TextButton(onPressed: onSwitchRole, child: const Text('Switch Role')),
            ),
          ),
          const SizedBox(height: 12),
          SchoolOneSectionHead(
            title: 'Quick Access',
            actionLabel: 'All Modules',
            onAction: onOpenDrawer,
          ),
          const SizedBox(height: 8),
          SchoolOneQuickGrid(
            tiles: tiles,
            onTapTile: (t) => onTapTile(t.id),
          ),
          const SizedBox(height: 16),
          const SchoolOneSubSectionLabel('School at a glance'),
          SchoolOneStatGrid(
            items: [
              SchoolOneStatItem(
                label: 'Students',
                value: '${state.totalStudents}',
                icon: Icons.groups_outlined,
                color: SchoolOneColors.brand,
                bgColor: SchoolOneColors.brandSoft,
              ),
              SchoolOneStatItem(
                label: 'Attendance',
                value: '${state.presentTodayPct}%',
                icon: Icons.fact_check_outlined,
                color: SchoolOneColors.green,
                bgColor: SchoolOneColors.greenSoft,
              ),
              SchoolOneStatItem(
                label: 'Fee Collected',
                value: '₹${state.feesCollectedLakhs}L',
                icon: Icons.account_balance_wallet_outlined,
                color: SchoolOneColors.blue,
                bgColor: SchoolOneColors.blueSoft,
              ),
              SchoolOneStatItem(
                label: 'Staff Present',
                value: '${state.staffPresentCount}',
                icon: Icons.badge_outlined,
                color: SchoolOneColors.purple,
                bgColor: SchoolOneColors.purpleSoft,
              ),
            ],
          ),
          SchoolOneAlertCard(
            title: 'Needs attention',
            alerts: alerts,
            onTapAlert: onTapTile,
          ),
          const SizedBox(height: 14),
          SchoolOneSectionHead(
            title: 'Upcoming Events',
            actionLabel: 'View Calendar',
            onAction: onViewAllEvents,
          ),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: onViewAllEvents),
        ],
      ),
    );
  }
}
