import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'company_models.dart';

class CompanyDashboardBody extends StatelessWidget {
  const CompanyDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
    required this.onSwitchRole,
  });

  final CompanyPortalState state;
  final ValueChanged<String> onTapTile;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;
  final VoidCallback onSwitchRole;

  @override
  Widget build(BuildContext context) {
    final alerts = [
      SchoolOneAlertRowData(
        icon: Icons.workspace_premium_outlined,
        title: '${state.trialCount} trial school expiring soon',
        subtitle: 'Vidya Jyothi High School · 640 students.',
        badgeLabel: 'Review',
        bgColor: SchoolOneColors.amberSoft,
        fgColor: SchoolOneColors.amberText,
        targetId: 'subscriptions',
      ),
      SchoolOneAlertRowData(
        icon: Icons.hub_outlined,
        title: 'External gateway keys not provisioned',
        subtitle: 'UPI, WhatsApp BSP, SMS DLT & RTSP NVR in sandbox.',
        badgeLabel: 'Config',
        bgColor: SchoolOneColors.blueSoft,
        fgColor: SchoolOneColors.blueText,
        targetId: 'integrations',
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
            tiles: companyQuickTiles,
            onTapTile: (t) => onTapTile(t.id),
          ),
          const SizedBox(height: 16),
          const SchoolOneSubSectionLabel('Platform at a glance'),
          SchoolOneStatGrid(
            items: [
              SchoolOneStatItem(
                label: 'Active Schools',
                value: '${state.tenants.length}',
                icon: Icons.domain_outlined,
                color: SchoolOneColors.brand,
                bgColor: SchoolOneColors.brandSoft,
              ),
              SchoolOneStatItem(
                label: 'Total Students',
                value: '${state.totalStudents}',
                icon: Icons.groups_outlined,
                color: SchoolOneColors.green,
                bgColor: SchoolOneColors.greenSoft,
              ),
              SchoolOneStatItem(
                label: 'Open Tickets',
                value: '${state.tickets.length}',
                icon: Icons.confirmation_number_outlined,
                color: SchoolOneColors.amberText,
                bgColor: SchoolOneColors.amberSoft,
              ),
              const SchoolOneStatItem(
                label: 'Role APKs',
                value: '6 Built',
                icon: Icons.apps_rounded,
                color: SchoolOneColors.purple,
                bgColor: SchoolOneColors.purpleSoft,
              ),
            ],
          ),
          SchoolOneAlertCard(
            title: 'Platform alerts',
            alerts: alerts,
            onTapAlert: onTapTile,
          ),
          const SizedBox(height: 14),
          SchoolOneSectionHead(
            title: 'Release Calendar',
            actionLabel: 'View All',
            onAction: onViewAllEvents,
          ),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: onViewAllEvents),
        ],
      ),
    );
  }
}
