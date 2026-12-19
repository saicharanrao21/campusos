import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'admin_models.dart';

class AdminModuleScreen extends StatelessWidget {
  const AdminModuleScreen({
    super.key,
    required this.screenId,
    required this.state,
    required this.onPublishExams,
    required this.onLogVisitor,
    required this.onUndoAudit,
    required this.onOpenSignIn,
  });

  final String screenId;
  final AdminPortalState state;
  final VoidCallback onPublishExams;
  final VoidCallback onLogVisitor;
  final VoidCallback onUndoAudit;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    // Explicit RBAC guardrails for HR/Payroll & Clinical Health modules
    if (screenId == 'hr' && !state.canAccessHr) {
      return _rbacLocked('HR & Payroll', 'Requires HR or School Admin role (current: ${state.activeRole.roleLabel}).');
    }
    if (screenId == 'health' && !state.canAccessHealth) {
      return _rbacLocked('Student Health Records', 'Clinical data requires School Nurse or Admin role (current: ${state.activeRole.roleLabel}).');
    }

    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        if (screenId == 'transport')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(child: Text('Fleet Control · 14 Active Buses', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
                      SchoolOneBadge.success('Live Sim'),
                    ],
                  ),
                  const SizedBox(height: 10),
                  const SchoolOneBusMap(
                    busLabel: 'Bus 12',
                    stops: AdminPortalState.routeStops,
                    progress: 0.45,
                    highlightStopId: 'cm',
                  ),
                  const SizedBox(height: 10),
                  const SchoolOneRuleNote(text: 'Bus 12 (North Route) · GPS telemetry synced · Zero active SOS alerts.'),
                ],
              ),
            ),
          )
        else if (screenId == 'exams')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(child: Text('Term 2 Publish Gate', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
                      state.examsPublished ? SchoolOneBadge.success('Published') : SchoolOneBadge.warning('Moderation Done'),
                    ],
                  ),
                  const SizedBox(height: 8),
                  const Text('All 12 sections submitted marks. Publishing releases NEP 2020 Holistic Progress Cards to Parent & Student apps.'),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: state.examsPublished ? null : onPublishExams,
                      child: Text(state.examsPublished ? 'Published to Parents & Students' : 'Approve & Publish Results'),
                    ),
                  ),
                ],
              ),
            ),
          )
        else if (screenId == 'frontdesk')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Front Desk · ${state.visitorsToday} Visitors Logged Today', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                  const SizedBox(height: 10),
                  FilledButton.icon(
                    onPressed: onLogVisitor,
                    icon: const Icon(Icons.person_add_alt_1_outlined),
                    label: const Text('Log New Visitor Pass'),
                  ),
                ],
              ),
            ),
          )
        else if (screenId == 'gatepass' || screenId == 'idcards' || screenId == 'certificates')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  SchoolOneQrMatrix(seed: 'COS-${screenId.toUpperCase()}-2026', size: 112),
                  const SizedBox(height: 10),
                  Text(_labelFor(screenId), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
                  const SizedBox(height: 4),
                  SchoolOneBadge.success('QR Signed & Verifiable'),
                ],
              ),
            ),
          )
        else if (screenId == 'cctv')
          const Card(
            child: Padding(
              padding: EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Icon(Icons.videocam_off_outlined, color: SchoolOneColors.amberText),
                      SizedBox(width: 8),
                      Expanded(child: Text('Campus CCTV / NVR Feeds', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15))),
                    ],
                  ),
                  SizedBox(height: 8),
                  SchoolOneRuleNote(
                    text: 'Configuration required: RTSP NVR bridge credentials are not provisioned in this sandbox build. No fake camera stream is displayed.',
                  ),
                ],
              ),
            ),
          )
        else if (screenId == 'audit') ...[
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(child: SchoolOneSectionHead(title: 'Immutable Audit Trail')),
              OutlinedButton.icon(
                onPressed: state.auditEntries.length > 1 ? onUndoAudit : null,
                icon: const Icon(Icons.undo_rounded, size: 16),
                label: const Text('Undo Last'),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ...state.auditEntries.map(
            (a) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  leading: SchoolOneBadge.info(a.$1),
                  title: Text(a.$3, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${a.$2} · ${a.$4}'),
                ),
              ),
            ),
          ),
        ] else if (screenId == 'settings')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(state.schoolName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  const Text('Tenant RLS Active · Academic Year 2026–27'),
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
        else if (screenId == 'hr')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.badge_outlined, color: SchoolOneColors.purple), title: Text('Staff Roster · 84/88 Present'), subtitle: Text('4 approved leaves today')),
                ListTile(leading: Icon(Icons.payments_outlined, color: SchoolOneColors.green), title: Text('December Payroll Batch'), subtitle: Text('Verified · HR/Admin access logged')),
              ],
            ),
          )
        else if (screenId == 'health')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.medical_services_outlined, color: SchoolOneColors.red), title: Text('Infirmary Log · 2 visits today'), subtitle: Text('Nurse/Admin RBAC enforced')),
                ListTile(leading: Icon(Icons.vaccines_outlined, color: SchoolOneColors.blue), title: Text('Annual Health Screening'), subtitle: Text('94% completed across grades 1–10')),
              ],
            ),
          )
        else if (screenId == 'calendar') ...[
          const SchoolOneSectionHead(title: 'School Events Calendar'),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: () {}),
        ] else
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.dashboard_customize_outlined, color: SchoolOneColors.brand),
                  title: Text(_labelFor(screenId), style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: Text('Role scope: ${state.activeRole.roleLabel} · CampusOS RLS'),
                ),
                const Divider(height: 1),
                const ListTile(title: Text('Primary Campus Summary'), subtitle: Text('1,248 students · 84 staff · Active records'), trailing: Icon(Icons.chevron_right)),
                const ListTile(title: Text('Export / Print Ready'), subtitle: Text('Audit event logged on export'), trailing: Icon(Icons.download_outlined)),
              ],
            ),
          ),
      ],
    );
  }

  Widget _rbacLocked(String module, String message) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          color: CampusOsColors.dangerBg,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.lock_outline, color: CampusOsColors.dangerText, size: 32),
                const SizedBox(height: 10),
                Text('Access Denied · $module', style: const TextStyle(color: CampusOsColors.dangerText, fontWeight: FontWeight.w800, fontSize: 16)),
                const SizedBox(height: 6),
                Text(message, style: const TextStyle(color: CampusOsColors.dangerText)),
              ],
            ),
          ),
        ),
      ],
    );
  }

  String _labelFor(String id) => switch (id) {
        'students' => 'Students 360° Directory',
        'attendance' => 'Campus Attendance Roll-Up',
        'fees' => 'Fees & Concessions Desk',
        'accounts' => 'Accounts & GST Ledger',
        'timetable' => 'Master Timetable Builder',
        'library' => 'Library Catalog & Circulation',
        'hostel' => 'Hostel & Mess Allocation',
        'canteen' => 'Canteen POS & Wallets',
        'biometric' => 'Biometric & QR Gate Sync',
        'admissions' => 'Admissions CRM Pipeline',
        'inventory' => 'Inventory & Asset Register',
        'gatepass' => 'Gate Pass QR Issuer',
        'idcards' => 'Student & Staff ID Cards',
        'certificates' => 'TC & Bonafide Certificates',
        'alumni' => 'Alumni Network',
        'compliance' => 'RTE / CBSE / DPDP Compliance',
        'importexport' => 'CSV Import / Export Hub',
        'reports' => '360° Executive Reports',
        _ => 'Admin Module',
      };
}
