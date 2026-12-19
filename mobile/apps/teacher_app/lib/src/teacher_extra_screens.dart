import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'teacher_models.dart';

class TeacherModuleScreen extends StatelessWidget {
  const TeacherModuleScreen({
    super.key,
    required this.screenId,
    required this.state,
    required this.onAddTask,
    required this.onApplyLeave,
    required this.onOpenSignIn,
  });

  final String screenId;
  final TeacherPortalState state;
  final void Function(String kind, String title) onAddTask;
  final void Function(String range, String type) onApplyLeave;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        if (screenId == 'profile')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      SchoolOneAvatar(name: state.teacherName, size: 54),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(state.teacherName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                            const Text('Class 6B Coordinator · Senior Mathematics', style: TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 22),
                  const Text('Casual Leave Balance: 8 days · CPD Hours: 18 hrs'),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: onOpenSignIn,
                    icon: const Icon(Icons.login_outlined),
                    label: const Text('Connect CampusOS Server'),
                  ),
                ],
              ),
            ),
          ),
        if (screenId == 'assignments' || screenId == 'lessons') ...[
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: () => onAddTask('Homework', 'Quadratic Roots Ex 5.1'),
                  icon: const Icon(Icons.add_task),
                  label: const Text('Assign Homework'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => onAddTask('Lesson Plan', 'Coordinate Geometry Unit 5'),
                  icon: const Icon(Icons.menu_book_outlined),
                  label: const Text('Submit Plan'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...state.tasks.map(
            (t) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  title: Text(t.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${t.kind} · ${t.section}'),
                  trailing: SchoolOneBadge.success(t.status),
                ),
              ),
            ),
          ),
        ],
        if (screenId == 'students' || screenId == 'syllabus') ...[
          const SchoolOneSectionHead(title: 'Assigned Classes & Syllabus Scope'),
          const SizedBox(height: 8),
          ...state.sections.map(
            (sec) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(sec.name, style: const TextStyle(fontWeight: FontWeight.w800))),
                          SchoolOneBadge.info('${sec.studentCount} students'),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('${sec.subject} · ${sec.syllabusPct}% complete', style: const TextStyle(color: SchoolOneColors.muted)),
                      const SizedBox(height: 8),
                      SchoolOneProgressBar(value: sec.syllabusPct / 100),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
        if (screenId == 'timetable')
          const Card(
            child: Column(
              children: [
                ListTile(leading: Icon(Icons.schedule), title: Text('08:30 AM · Class 6B Mathematics'), subtitle: Text('Room 204 · Linear Equations')),
                ListTile(leading: Icon(Icons.swap_horiz), title: Text('10:15 AM · Class 7A Substitution'), subtitle: Text('Covering for Mr. Verma')),
                ListTile(leading: Icon(Icons.schedule), title: Text('12:00 PM · Class 6B Geometry Lab'), subtitle: Text('Maths Lab 1')),
                ListTile(leading: Icon(Icons.schedule), title: Text('02:15 PM · Class 7A Doubt Clinic'), subtitle: Text('Room 302')),
              ],
            ),
          ),
        if (screenId == 'notices' || screenId == 'calendar') ...[
          const SchoolOneSectionHead(title: 'Upcoming Events'),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: () {}),
          const SchoolOneSubSectionLabel('Approved DLT Parent Templates'),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: ['PTM Slot Confirmation', 'Lab Journal Reminder', 'Academic Appreciation']
                    .map(
                      (tpl) => ActionChip(
                        label: Text(tpl),
                        onPressed: () {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Queued DLT-approved template: $tpl')),
                          );
                        },
                      ),
                    )
                    .toList(growable: false),
              ),
            ),
          ),
        ],
        if (screenId == 'leaves') ...[
          FilledButton.icon(
            onPressed: () => onApplyLeave('30 Dec 2026', 'Personal Leave'),
            icon: const Icon(Icons.event_note_outlined),
            label: const Text('Apply Casual Leave'),
          ),
          const SizedBox(height: 12),
          ...state.leaveRequests.map(
            (l) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  title: Text(l.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(l.$2),
                  trailing: l.$3 == 'Approved' ? SchoolOneBadge.success(l.$3) : SchoolOneBadge.warning(l.$3),
                ),
              ),
            ),
          ),
        ],
        if (screenId == 'courses' ||
            screenId == 'cbt' ||
            screenId == 'liveclasses' ||
            screenId == 'evaluation' ||
            screenId == 'assessments' ||
            screenId == 'labs' ||
            screenId == 'rooms' ||
            screenId == 'exams' ||
            screenId == 'behaviour')
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.class_outlined, color: SchoolOneColors.brand),
                  title: Text(_labelFor(screenId), style: const TextStyle(fontWeight: FontWeight.w800)),
                  subtitle: const Text('Scoped to assigned Class 6B & Class 7A sections.'),
                ),
                const Divider(height: 1),
                const ListTile(title: Text('Class 6B · Mathematics'), subtitle: Text('Active · 40 students'), trailing: Icon(Icons.chevron_right)),
                const ListTile(title: Text('Class 7A · Mathematics'), subtitle: Text('Active · 38 students'), trailing: Icon(Icons.chevron_right)),
              ],
            ),
          ),
      ],
    );
  }

  String _labelFor(String id) => switch (id) {
        'courses' => 'Online Courses (LMS)',
        'cbt' => 'Online Exams & Question Bank',
        'liveclasses' => 'Live Classes Scheduler',
        'evaluation' => 'Digital Evaluation Queue',
        'assessments' => 'Formative Assessments',
        'labs' => 'Science & Maths Lab Bookings',
        'rooms' => 'Room Allocations',
        'exams' => 'Exam Invigilation Schedule',
        'behaviour' => 'Student Merit & Remarks',
        _ => 'Module',
      };
}

class TeacherChatScreen extends StatefulWidget {
  const TeacherChatScreen({super.key, required this.state, required this.onSend});
  final TeacherPortalState state;
  final ValueChanged<String> onSend;

  @override
  State<TeacherChatScreen> createState() => _TeacherChatScreenState();
}

class _TeacherChatScreenState extends State<TeacherChatScreen> {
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
              const SchoolOneRuleNote(text: 'Parent chat with Aarav Rao’s family · Quiet hours active 9 PM–7 AM.'),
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
                  decoration: const InputDecoration(hintText: 'Message parent...'),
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
