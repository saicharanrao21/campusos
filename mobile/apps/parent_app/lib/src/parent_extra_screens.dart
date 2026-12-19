import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'parent_models.dart';
import 'parent_screens.dart';

class ParentResultsScreen extends StatelessWidget {
  const ParentResultsScreen({super.key, required this.state, required this.onSelectChild});
  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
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
                Row(
                  children: [
                    SchoolOneAvatar(name: c.name, size: 42),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('${c.name} · Term 1 Report Card', style: const TextStyle(fontWeight: FontWeight.w800)),
                          Text('${c.gradeSection} · ${c.admissionNo}', style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted)),
                        ],
                      ),
                    ),
                    SchoolOneBadge.success('Published'),
                  ],
                ),
                const Divider(height: 22),
                ...c.recentMarks.map(
                  (m) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      children: [
                        Expanded(child: Text(m.$1, style: const TextStyle(fontWeight: FontWeight.w600))),
                        Text('${m.$2}/${m.$3}', style: const TextStyle(fontWeight: FontWeight.w800)),
                        const SizedBox(width: 10),
                        SchoolOneBadge.info(m.$4),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                const SchoolOneRuleNote(
                  text: 'NEP 2020 Holistic Progress: Strong analytical thinking & collaborative lab skills.',
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class ParentTimetableScreen extends StatelessWidget {
  const ParentTimetableScreen({super.key, required this.state, required this.onSelectChild});
  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(children: state.children, selectedId: c.id, onSelect: onSelectChild),
        Card(
          child: Column(
            children: c.timetable
                .map(
                  (t) => ListTile(
                    leading: SchoolOneBadge(label: t.$1.split(' ').first),
                    title: Text(t.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text('${t.$1} · ${t.$3}'),
                  ),
                )
                .toList(growable: false),
          ),
        ),
      ],
    );
  }
}

class ParentHomeworkScreen extends StatelessWidget {
  const ParentHomeworkScreen({
    super.key,
    required this.state,
    required this.onSelectChild,
    required this.onToggle,
  });

  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;
  final ValueChanged<String> onToggle;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(children: state.children, selectedId: c.id, onSelect: onSelectChild),
        ...c.homework.map(
          (h) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: CheckboxListTile(
                value: h.completed,
                onChanged: (_) => onToggle(h.id),
                title: Text(h.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${h.subject} · Due ${h.dueDate}'),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class ParentNoticesScreen extends StatelessWidget {
  const ParentNoticesScreen({
    super.key,
    required this.state,
    required this.onAcknowledge,
  });

  final ParentPortalState state;
  final ValueChanged<String> onAcknowledge;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        const SchoolOneSectionHead(title: 'Upcoming Events'),
        const SizedBox(height: 8),
        SchoolOneEventsCard(events: state.events, onViewAll: () {}),
        const SchoolOneSubSectionLabel('Circulars & PTM Notices'),
        ...state.messages.map(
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
                        SchoolOneBadge.info(m.category),
                        Text(m.sentAt, style: const TextStyle(fontSize: 11.5, color: SchoolOneColors.muted)),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(m.title, style: const TextStyle(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 4),
                    Text(m.body, style: const TextStyle(fontSize: 13)),
                    const SizedBox(height: 8),
                    if (!m.acknowledged)
                      OutlinedButton.icon(
                        onPressed: () => onAcknowledge(m.id),
                        icon: const Icon(Icons.check_circle_outline, size: 17),
                        label: const Text('Acknowledge Notice'),
                      )
                    else
                      SchoolOneBadge.success('Acknowledged'),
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

class ParentChatScreen extends StatefulWidget {
  const ParentChatScreen({super.key, required this.state, required this.onSend});
  final ParentPortalState state;
  final ValueChanged<String> onSend;

  @override
  State<ParentChatScreen> createState() => _ParentChatScreenState();
}

class _ParentChatScreenState extends State<ParentChatScreen> {
  final _ctrl = TextEditingController();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(14),
            children: [
              const SchoolOneRuleNote(text: 'Direct chat with Class Teacher · Respects quiet hours (9 PM–7 AM).'),
              const SizedBox(height: 10),
              ...widget.state.chatLog.map((m) => SchoolOneChatBubble(text: m.text, isMe: m.isMe, meta: m.time)),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 12),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _ctrl,
                  decoration: const InputDecoration(hintText: 'Message class teacher...'),
                  onSubmitted: (v) {
                    widget.onSend(v);
                    _ctrl.clear();
                  },
                ),
              ),
              const SizedBox(width: 8),
              SizedBox(
                width: 48,
                height: 48,
                child: FilledButton(
                  style: FilledButton.styleFrom(padding: EdgeInsets.zero),
                  onPressed: () {
                    widget.onSend(_ctrl.text);
                    _ctrl.clear();
                  },
                  child: const Icon(Icons.send_rounded, size: 19),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class ParentCampusModuleScreen extends StatelessWidget {
  const ParentCampusModuleScreen({
    super.key,
    required this.screenId,
    required this.state,
    required this.onSelectChild,
    required this.onTopUpCanteen,
    required this.onRequestGatePass,
    required this.onToggleConsent,
    required this.onSurveyRate,
  });

  final String screenId;
  final ParentPortalState state;
  final ValueChanged<String> onSelectChild;
  final ValueChanged<int> onTopUpCanteen;
  final void Function(String type, String reason) onRequestGatePass;
  final void Function(String key, bool val) onToggleConsent;
  final ValueChanged<int> onSurveyRate;

  @override
  Widget build(BuildContext context) {
    final c = state.selectedChild;
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        ParentChildChipBar(children: state.children, selectedId: c.id, onSelect: onSelectChild),
        if (screenId == 'library') ...c.libraryLoans.map(
          (b) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.local_library_outlined, color: SchoolOneColors.blue),
                title: Text(b.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(b.$2),
                trailing: b.$3 ? SchoolOneBadge.danger('Overdue') : SchoolOneBadge.success('Active'),
              ),
            ),
          ),
        ),
        if (screenId == 'canteen') ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Canteen Meal Ledger', style: TextStyle(color: SchoolOneColors.muted)),
                  const SizedBox(height: 4),
                  Text('₹${c.canteenBalance}', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    onPressed: () => onTopUpCanteen(200),
                    icon: const Icon(Icons.add_card_outlined),
                    label: const Text('Top Up +₹200 (UPI)'),
                  ),
                ],
              ),
            ),
          ),
          const SchoolOneSubSectionLabel('Recent Meals'),
          const Card(
            child: Column(
              children: [
                ListTile(title: Text('Veg Pulao & Curd'), subtitle: Text('Today · 12:40 PM'), trailing: Text('₹60', style: TextStyle(fontWeight: FontWeight.w800))),
                ListTile(title: Text('Idli Sambar Breakfast'), subtitle: Text('Yesterday · 08:20 AM'), trailing: Text('₹40', style: TextStyle(fontWeight: FontWeight.w800))),
              ],
            ),
          ),
        ],
        if (screenId == 'health') ...c.healthNotes.map(
          (h) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.favorite_outline, color: SchoolOneColors.red),
                title: Text(h.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text(h.$2),
                trailing: Text(h.$3, style: const TextStyle(fontSize: 11.5, color: SchoolOneColors.muted)),
              ),
            ),
          ),
        ),
        if (screenId == 'behaviour') ...c.behaviourRemarks.map(
          (r) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                leading: const Icon(Icons.star_outline_rounded, color: SchoolOneColors.amberBright),
                title: Text(r.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${r.$1} · ${r.$3}'),
              ),
            ),
          ),
        ),
        if (screenId == 'gatepass') ...[
          FilledButton.icon(
            onPressed: () => onRequestGatePass('Early Pickup', 'Medical visit'),
            icon: const Icon(Icons.qr_code_outlined),
            label: const Text('Request Early Pickup Pass'),
          ),
          const SizedBox(height: 12),
          ...state.gatePasses.where((g) => g.childId == c.id).map(
                (g) => Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          SchoolOneQrMatrix(seed: g.id, size: 74),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('${g.id} · ${g.type}', style: const TextStyle(fontWeight: FontWeight.w800)),
                                Text(g.dateLabel, style: const TextStyle(fontSize: 12, color: SchoolOneColors.muted)),
                                Text(g.reason, style: const TextStyle(fontSize: 12.5)),
                                const SizedBox(height: 4),
                                SchoolOneBadge.success(g.status),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
        ],
        if (screenId == 'certificates')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                children: [
                  SchoolOneQrMatrix(seed: 'CERT-${c.admissionNo}', size: 74),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Bonafide Certificate', style: TextStyle(fontWeight: FontWeight.w800)),
                        Text('${c.name} · ${c.admissionNo}', style: const TextStyle(fontSize: 12.5, color: SchoolOneColors.muted)),
                        const SizedBox(height: 6),
                        SchoolOneBadge.success('QR Verified'),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        if (screenId == 'surveys')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('School Experience Feedback', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                  const SizedBox(height: 6),
                  const Text('How satisfied are you with communication & transport?'),
                  const SizedBox(height: 10),
                  Row(
                    children: List.generate(
                      5,
                      (i) => IconButton(
                        onPressed: () => onSurveyRate(i + 1),
                        icon: Icon(
                          i < state.surveyRating ? Icons.star_rounded : Icons.star_outline_rounded,
                          color: SchoolOneColors.amberBright,
                          size: 32,
                        ),
                      ),
                    ),
                  ),
                  if (state.surveyRating > 0) SchoolOneBadge.success('Recorded ${state.surveyRating}/5 stars'),
                ],
              ),
            ),
          ),
        if (screenId == 'consents')
          Card(
            child: Column(
              children: [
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
                  title: const Text('Yearbook & Event Photos'),
                  value: state.consents['yearbook_photos'] ?? false,
                  onChanged: (v) => onToggleConsent('yearbook_photos', v),
                ),
              ],
            ),
          ),
        if (screenId == 'exams')
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.assignment_outlined, color: SchoolOneColors.brand),
                  title: const Text('Unit Test 2 — Mathematics', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('26 Dec 2026 · 09:00 AM · Hall A'),
                  trailing: SchoolOneBadge.success('Hall Ticket Ready'),
                ),
                ListTile(
                  leading: const Icon(Icons.assignment_outlined, color: SchoolOneColors.brand),
                  title: const Text('Unit Test 2 — General Science', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('28 Dec 2026 · 09:00 AM · Hall A'),
                  trailing: SchoolOneBadge.info('Scheduled'),
                ),
              ],
            ),
          ),
        if (screenId == 'profile')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      SchoolOneAvatar(name: c.name, size: 54),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(c.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                            Text('${c.gradeSection} · Roll ${c.rollNo} · ${c.admissionNo}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 22),
                  Text('Attendance: ${c.attendancePct.toStringAsFixed(1)}% · ${c.todayStatus}'),
                  const SizedBox(height: 4),
                  Text('Bus: ${c.busLabel} (${c.busRoute}) · Stop: ${c.busStop}'),
                  const SizedBox(height: 4),
                  Text('Canteen Meal Balance: ₹${c.canteenBalance}'),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
