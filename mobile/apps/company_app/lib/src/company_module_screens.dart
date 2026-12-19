import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'company_models.dart';

class CompanyModuleScreen extends StatelessWidget {
  const CompanyModuleScreen({
    super.key,
    required this.screenId,
    required this.state,
    required this.onOpenSignIn,
  });

  final String screenId;
  final CompanyPortalState state;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        if (screenId == 'subscriptions') ...[
          const SchoolOneSectionHead(title: 'Schools & Subscriptions'),
          const SizedBox(height: 8),
          ...state.tenants.map(
            (t) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: SchoolOneAvatar(name: t.$1, size: 40),
                  title: Text(t.$1, style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text('${t.$2} Plan · ${t.$3} students'),
                  trailing: t.$4 == 'Trial' ? SchoolOneBadge.warning(t.$4) : SchoolOneBadge.success(t.$4),
                ),
              ),
            ),
          ),
        ] else if (screenId == 'integrations') ...[
          const SchoolOneRuleNote(
            text: 'Honest config status: external production secrets are not configured in this sandbox environment.',
          ),
          const SizedBox(height: 10),
          ...[
            ('Payment Gateway (UPI / Razorpay)', 'Config Required'),
            ('WhatsApp Business BSP', 'Config Required'),
            ('DLT SMS Provider', 'Config Required'),
            ('RTSP CCTV / NVR Bridge', 'Config Required'),
            ('PostgreSQL RLS Multi-Tenant DB', 'Active (Local)'),
          ].map(
            (i) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  leading: Icon(
                    i.$2.startsWith('Active') ? Icons.check_circle_outline : Icons.settings_input_component_outlined,
                    color: i.$2.startsWith('Active') ? SchoolOneColors.green : SchoolOneColors.amberText,
                  ),
                  title: Text(i.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                  trailing: i.$2.startsWith('Active') ? SchoolOneBadge.success(i.$2) : SchoolOneBadge.warning(i.$2),
                ),
              ),
            ),
          ),
        ] else if (screenId == 'apps') ...[
          const SchoolOneSectionHead(title: 'Apps Center · 6 Standalone Role APKs'),
          const SizedBox(height: 8),
          ...[
            ('Parent App', 'campusos_parent_app · Parent & Guardian'),
            ('Student App', 'campusos_student_app · Student & CBT'),
            ('Teacher App', 'campusos_teacher_app · Faculty & TST-021 Offline'),
            ('Driver App', 'campusos_driver_app · Fleet Safety & SOS'),
            ('Admin App', 'campusos_admin_app · 9 School Office Roles'),
            ('Company App', 'campusos_company_app · 5 SaaS Platform Roles'),
          ].map(
            (a) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  leading: const Icon(Icons.android_rounded, color: SchoolOneColors.green),
                  title: Text(a.$1, style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text(a.$2),
                  trailing: SchoolOneBadge.info('Flutter M3'),
                ),
              ),
            ),
          ),
        ] else if (screenId == 'billing')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.account_balance_outlined, color: SchoolOneColors.green), title: Text('Estimated MRR · ₹4.85L'), subtitle: Text('3 Enterprise/Pro + 1 Trial conversion pending')),
                ListTile(leading: Icon(Icons.receipt_long_outlined, color: SchoolOneColors.brand), title: Text('GST Invoice Series · FY 2026–27'), subtitle: Text('All paid invoices reconciled')),
              ],
            ),
          )
        else if (screenId == 'erp')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.web_outlined, color: SchoolOneColors.blue), title: Text('Next.js Web ERP'), subtitle: Text('25 role-scoped web routes · 27 build routes')),
                ListTile(leading: Icon(Icons.security_outlined, color: SchoolOneColors.green), title: Text('NestJS API & PostgreSQL RLS'), subtitle: Text('Tenant isolation verified by automated tests')),
              ],
            ),
          )
        else if (screenId == 'storage')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.backup_outlined, color: SchoolOneColors.green), title: Text('Daily Schema Backups'), subtitle: Text('Last snapshot verified in ap-south-1')),
                ListTile(leading: Icon(Icons.cloud_done_outlined, color: SchoolOneColors.blue), title: Text('Object Storage'), subtitle: Text('Local sandbox adapter active · S3 ready')),
              ],
            ),
          )
        else if (screenId == 'settings' || screenId == 'profile')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(state.orgName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  Text('${state.activeRole.name} · ${state.activeRole.title}', style: const TextStyle(color: SchoolOneColors.muted)),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: onOpenSignIn,
                    icon: const Icon(Icons.cloud_sync_outlined),
                    label: const Text('Connect CampusOS Server'),
                  ),
                ],
              ),
            ),
          )
        else if (screenId == 'calendar') ...[
          const SchoolOneSectionHead(title: 'Platform Release Calendar'),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: () {}),
        ] else
          Card(
            child: ListTile(
              leading: const Icon(Icons.cloud_done_outlined, color: SchoolOneColors.brand),
              title: Text(screenId == 'sync' ? 'Cloud Sync Health' : '360° Platform Reports', style: const TextStyle(fontWeight: FontWeight.w800)),
              subtitle: Text('${state.tenants.length} tenants · ${state.totalStudents} students · Offline-ready'),
            ),
          ),
      ],
    );
  }
}
