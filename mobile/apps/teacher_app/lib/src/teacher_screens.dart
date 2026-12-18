import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'teacher_models.dart';

class TeacherTodayTab extends StatelessWidget {
  const TeacherTodayTab({
    super.key,
    required this.state,
    required this.onJumpTab,
  });

  final TeacherPortalState state;
  final ValueChanged<int> onJumpTab;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        CampusOsHeroCard(
          title: 'Good morning, Teacher',
          subtitle: 'Class 6B Coordinator · 4 periods today · 40 students in roll-call scope',
          trailingChip: CampusOsStatusBadge(
            label: '${state.presentCount}/40 Present',
            tone: CampusOsBadgeTone.success,
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            const Expanded(
              child: CampusOsKpiCard(
                title: 'Periods Today',
                value: '4',
                semanticsLabel: '4 scheduled teaching periods today',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CampusOsKpiCard(
                title: 'Roll-Call',
                value: '${state.presentCount}/40',
                semanticsLabel: '${state.presentCount} of 40 present',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CampusOsKpiCard(
                title: 'Tasks Open',
                value: '${state.tasks.length}',
                semanticsLabel: '${state.tasks.length} teacher tasks active',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        const CampusOsSectionHeader(title: "Today's Teaching Schedule"),
        const SizedBox(height: 8),
        const Card(
          child: Padding(
            padding: EdgeInsets.all(14),
            child: Column(
              children: [
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(Icons.schedule),
                  title: Text('08:30 AM · Class 6B Mathematics'),
                  subtitle: Text('Room 204 · Linear Equations'),
                  trailing: CampusOsStatusBadge(label: 'Next', tone: CampusOsBadgeTone.success),
                ),
                Divider(),
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: Icon(Icons.swap_horiz),
                  title: Text('10:15 AM · Class 7A Substitution'),
                  subtitle: Text('Covering for Mr. Verma · Practice Drill'),
                  trailing: CampusOsStatusBadge(label: 'Substitution', tone: CampusOsBadgeTone.warning),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: FilledButton.icon(
                onPressed: () => onJumpTab(2),
                icon: const Icon(Icons.fact_check_outlined),
                label: const Text('Rapid Attendance'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: OutlinedButton.icon(
                onPressed: () => onJumpTab(3),
                icon: const Icon(Icons.grading_outlined),
                label: const Text('Marks Entry'),
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class TeacherClassesTab extends StatelessWidget {
  const TeacherClassesTab({super.key, required this.state});

  final TeacherPortalState state;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const CampusOsSectionHeader(
          title: 'Assigned Classes & Syllabus Scope',
          subtitle: 'Scoped by section-subject ABAC assignments.',
        ),
        const SizedBox(height: 10),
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
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(sec.name, style: Theme.of(context).textTheme.titleMedium),
                        ),
                        CampusOsStatusBadge(
                          label: '${sec.studentCount} students',
                          tone: CampusOsBadgeTone.neutral,
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text('${sec.subject} · Syllabus ${sec.syllabusPct}% complete'),
                    const SizedBox(height: 8),
                    LinearProgressIndicator(value: sec.syllabusPct / 100),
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

class TeacherAttendanceTab extends StatelessWidget {
  const TeacherAttendanceTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onMarkAllPresent,
    required this.onCycleStudent,
    required this.onSyncQueue,
    required this.onResolveConflicts,
  });

  final TeacherPortalState state;
  final CampusOsStrings strings;
  final VoidCallback onMarkAllPresent;
  final ValueChanged<String> onCycleStudent;
  final VoidCallback onSyncQueue;
  final VoidCallback onResolveConflicts;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${state.sectionName} · 40 Students Roll-Call',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text(
                  'Present: ${state.presentCount} · Absent: ${state.absentCount} · Queue Pending: ${state.queuedCount}',
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    Semantics(
                      container: true,
                      excludeSemantics: true,
                      button: true,
                      label: 'Mark all present for 40 students in Class 6B',
                      child: FilledButton.icon(
                        onPressed: onMarkAllPresent,
                        icon: const Icon(Icons.done_all),
                        label: Text(strings.markAllPresent),
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: onSyncQueue,
                      icon: const Icon(Icons.sync),
                      label: Text(strings.syncNow),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        if (state.conflictReasons.isNotEmpty) ...[
          const SizedBox(height: 12),
          Card(
            color: CampusOsColors.dangerBg,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Server Conflict Detected (Zero Silent Overwrite)',
                    style: TextStyle(
                      color: CampusOsColors.dangerText,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 6),
                  ...state.conflictReasons.map(
                    (c) => Text(
                      c.$2,
                      style: const TextStyle(color: CampusOsColors.dangerText),
                    ),
                  ),
                  const SizedBox(height: 10),
                  FilledButton(
                    onPressed: onResolveConflicts,
                    child: const Text('Keep Approved Server Leave'),
                  ),
                ],
              ),
            ),
          ),
        ],
        const SizedBox(height: 14),
        const CampusOsSectionHeader(
          title: 'Tap Student to Toggle (Present -> Absent -> Late)',
        ),
        const SizedBox(height: 8),
        ...state.roster.map((stu) {
          final (label, tone) = switch (stu.mark) {
            AttendanceMark.present => ('Present', CampusOsBadgeTone.success),
            AttendanceMark.absent => ('Absent', CampusOsBadgeTone.danger),
            AttendanceMark.late => ('Late', CampusOsBadgeTone.warning),
            AttendanceMark.unmarked => ('Unmarked', CampusOsBadgeTone.neutral),
          };
          return Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Card(
              child: ListTile(
                onTap: () => onCycleStudent(stu.id),
                leading: CircleAvatar(
                  backgroundColor: CampusOsColors.brand100,
                  child: Text(
                    '${stu.rollNumber}',
                    style: const TextStyle(
                      color: CampusOsColors.brand700,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                title: Text(stu.name),
                trailing: CampusOsStatusBadge(label: label, tone: tone),
              ),
            ),
          );
        }),
      ],
    );
  }
}

class TeacherTasksTab extends StatefulWidget {
  const TeacherTasksTab({
    super.key,
    required this.state,
    required this.onAddTask,
    required this.onAdjustScore,
    required this.onSubmitModeration,
  });

  final TeacherPortalState state;
  final void Function(String kind, String title) onAddTask;
  final void Function(String studentId, int score) onAdjustScore;
  final VoidCallback onSubmitModeration;

  @override
  State<TeacherTasksTab> createState() => _TeacherTasksTabState();
}

class _TeacherTasksTabState extends State<TeacherTasksTab> {
  int _segment = 0;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: 0, label: Text('Homework & Plans')),
            ButtonSegment(value: 1, label: Text('Marks Entry')),
          ],
          selected: {_segment},
          onSelectionChanged: (v) => setState(() => _segment = v.first),
        ),
        const SizedBox(height: 14),
        if (_segment == 0) ...[
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: () =>
                      widget.onAddTask('Homework', 'Quadratic Roots Ex 5.1'),
                  icon: const Icon(Icons.add_task),
                  label: const Text('Assign Homework'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => widget.onAddTask(
                    'Lesson Plan',
                    'Coordinate Geometry Unit 5',
                  ),
                  icon: const Icon(Icons.menu_book_outlined),
                  label: const Text('Submit Plan'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...widget.state.tasks.map(
            (t) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Card(
                child: ListTile(
                  title: Text(t.title),
                  subtitle: Text('${t.kind} · ${t.section}'),
                  trailing: CampusOsStatusBadge(
                    label: t.status,
                    tone: CampusOsBadgeTone.success,
                  ),
                ),
              ),
            ),
          ),
        ] else ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'Term 2 Maths · Subject Teacher Scoped',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                      CampusOsStatusBadge(
                        label: widget.state.moderationSubmitted
                            ? 'Moderation Locked'
                            : 'Draft Open',
                        tone: widget.state.moderationSubmitted
                            ? CampusOsBadgeTone.success
                            : CampusOsBadgeTone.warning,
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ...widget.state.roster.take(5).map(
                        (s) => ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text('${s.rollNumber}. ${s.name}'),
                          trailing: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              IconButton(
                                tooltip: 'Decrease marks',
                                onPressed: widget.state.moderationSubmitted
                                    ? null
                                    : () => widget.onAdjustScore(s.id, s.marksScore - 1),
                                icon: const Icon(Icons.remove_circle_outline),
                              ),
                              Text(
                                '${s.marksScore}/100',
                                style: const TextStyle(fontWeight: FontWeight.w700),
                              ),
                              IconButton(
                                tooltip: 'Increase marks',
                                onPressed: widget.state.moderationSubmitted
                                    ? null
                                    : () => widget.onAdjustScore(s.id, s.marksScore + 1),
                                icon: const Icon(Icons.add_circle_outline),
                              ),
                            ],
                          ),
                        ),
                      ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: widget.state.moderationSubmitted
                          ? null
                          : widget.onSubmitModeration,
                      child: Text(
                        widget.state.moderationSubmitted
                            ? 'Submitted for Moderation Approval'
                            : 'Submit to Moderation Gate',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class TeacherMoreTab extends StatelessWidget {
  const TeacherMoreTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onLocaleChange,
    required this.onOfflineToggle,
    required this.onOpenSignIn,
  });

  final TeacherPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<String> onLocaleChange;
  final ValueChanged<bool> onOfflineToggle;
  final VoidCallback onOpenSignIn;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Approved Parent Message Templates', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    'PTM Slot Confirmation',
                    'Lab Journal Reminder',
                    'Academic Appreciation',
                  ]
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
                Text('Faculty Account & Leave/CPD', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 4),
                const Text('Casual Leave Balance: 8 days · CPD Hours Logged: 18 hrs'),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: onOpenSignIn,
                  icon: const Icon(Icons.login_outlined),
                  label: Text(strings.signInLabel),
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
                  title: const Text('Offline Campus Area Simulation'),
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
