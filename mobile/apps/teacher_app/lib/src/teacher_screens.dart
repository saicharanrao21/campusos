import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'teacher_models.dart';

const teacherQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'profile', label: 'Profile', subtitle: 'Faculty card', icon: Icons.person_outline, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'calendar', label: 'Events', subtitle: 'School calendar', icon: Icons.event_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'attendance', label: 'Attendance', subtitle: 'Roll call (40)', icon: Icons.fact_check_outlined, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'exams', label: 'Exams', subtitle: 'Invigilation', icon: Icons.menu_book_outlined, tone: SchoolOneTone.lime),
  SchoolOneQuickTile(id: 'assignments', label: 'Assignments', subtitle: 'Homework & plans', icon: Icons.edit_note_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'timetable', label: 'Timetable', subtitle: 'My periods', icon: Icons.schedule_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'students', label: 'Students', subtitle: 'Assigned roster', icon: Icons.groups_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'notices', label: 'Notices', subtitle: 'Circulars & DLT', icon: Icons.campaign_outlined, tone: SchoolOneTone.purple),
  SchoolOneQuickTile(id: 'behaviour', label: 'Behaviour', subtitle: 'Merits & remarks', icon: Icons.star_outline_rounded, tone: SchoolOneTone.yellow),
  SchoolOneQuickTile(id: 'results', label: 'Results', subtitle: 'Marks entry', icon: Icons.grading_outlined, tone: SchoolOneTone.aqua),
  SchoolOneQuickTile(id: 'courses', label: 'Online Courses', subtitle: 'LMS modules', icon: Icons.play_lesson_outlined, tone: SchoolOneTone.pink),
  SchoolOneQuickTile(id: 'cbt', label: 'Online Exams', subtitle: 'CBT bank', icon: Icons.quiz_outlined, tone: SchoolOneTone.orange),
];

class TeacherDashboardBody extends StatelessWidget {
  const TeacherDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
  });

  final TeacherPortalState state;
  final ValueChanged<String> onTapTile;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;

  @override
  Widget build(BuildContext context) {
    final todo = <SchoolOneAlertRowData>[
      SchoolOneAlertRowData(
        icon: Icons.fact_check_outlined,
        title: 'Class 6B morning attendance',
        subtitle: '${state.presentCount}/40 marked · Queue: ${state.queuedCount}',
        badgeLabel: state.presentCount == 40 ? 'Done' : 'Mark',
        bgColor: state.conflictCount > 0 ? SchoolOneColors.redSoft : SchoolOneColors.brandSoft,
        fgColor: state.conflictCount > 0 ? SchoolOneColors.redText : SchoolOneColors.brand,
        targetId: 'attendance',
      ),
      SchoolOneAlertRowData(
        icon: Icons.grading_outlined,
        title: state.moderationSubmitted ? 'Term 2 Marks Locked' : 'Term 2 Marks Moderation Pending',
        subtitle: state.moderationSubmitted ? 'Submitted for coordinator review.' : 'Class 6B Mathematics draft still open.',
        badgeLabel: state.moderationSubmitted ? 'Locked' : 'Review',
        bgColor: state.moderationSubmitted ? SchoolOneColors.greenSoft : SchoolOneColors.amberSoft,
        fgColor: state.moderationSubmitted ? SchoolOneColors.greenText : SchoolOneColors.amberText,
        targetId: 'results',
      ),
    ];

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
            tiles: teacherQuickTiles,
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
          const SchoolOneSubSectionLabel('My day at a glance'),
          SchoolOneStatGrid(
            items: [
              const SchoolOneStatItem(
                label: 'Periods Today',
                value: '4',
                icon: Icons.schedule_outlined,
                color: SchoolOneColors.brand,
                bgColor: SchoolOneColors.brandSoft,
              ),
              SchoolOneStatItem(
                label: 'Roll-Call',
                value: '${state.presentCount}/40',
                icon: Icons.fact_check_outlined,
                color: SchoolOneColors.green,
                bgColor: SchoolOneColors.greenSoft,
              ),
              SchoolOneStatItem(
                label: 'Tasks Active',
                value: '${state.tasks.length}',
                icon: Icons.assignment_outlined,
                color: SchoolOneColors.blue,
                bgColor: SchoolOneColors.blueSoft,
              ),
              SchoolOneStatItem(
                label: 'Sync Conflicts',
                value: '${state.conflictCount}',
                icon: Icons.warning_amber_rounded,
                color: state.conflictCount > 0 ? SchoolOneColors.redText : SchoolOneColors.amberText,
                bgColor: state.conflictCount > 0 ? SchoolOneColors.redSoft : SchoolOneColors.amberSoft,
              ),
            ],
          ),
          SchoolOneAlertCard(
            title: 'To do',
            alerts: todo,
            onTapAlert: onTapTile,
          ),
          const SchoolOneSubSectionLabel("Today's periods"),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: SchoolOneBadge.success('08:30'),
                  title: const Text('Class 6B Mathematics', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('Room 204 · Linear Equations'),
                  trailing: SchoolOneBadge.success('Next'),
                  onTap: () => onTapTile('attendance'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: SchoolOneBadge.warning('10:15'),
                  title: const Text('Class 7A Substitution', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: const Text('Covering for Mr. Verma · Practice Drill'),
                  trailing: SchoolOneBadge.warning('Sub'),
                  onTap: () => onTapTile('timetable'),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class TeacherAttendanceScreen extends StatelessWidget {
  const TeacherAttendanceScreen({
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
      padding: const EdgeInsets.all(14),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${state.sectionName} · 40 Students Roll-Call',
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5),
                ),
                const SizedBox(height: 4),
                Text(
                  'Present: ${state.presentCount} · Absent: ${state.absentCount} · Queue Pending: ${state.queuedCount}',
                  style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5),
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
                    style: TextStyle(color: CampusOsColors.dangerText, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  ...state.conflictReasons.map(
                    (c) => Text(c.$2, style: const TextStyle(color: CampusOsColors.dangerText)),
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
        const SchoolOneSubSectionLabel('Tap Student to Toggle (Present -> Absent -> Late)'),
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
                  backgroundColor: SchoolOneColors.brandSoft,
                  child: Text(
                    '${stu.rollNumber}',
                    style: const TextStyle(color: SchoolOneColors.brand, fontWeight: FontWeight.w700),
                  ),
                ),
                title: Text(stu.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                trailing: CampusOsStatusBadge(label: label, tone: tone),
              ),
            ),
          );
        }),
      ],
    );
  }
}

class TeacherMarksScreen extends StatelessWidget {
  const TeacherMarksScreen({
    super.key,
    required this.state,
    required this.onAdjustScore,
    required this.onSubmitModeration,
  });

  final TeacherPortalState state;
  final void Function(String studentId, int score) onAdjustScore;
  final VoidCallback onSubmitModeration;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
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
                    const Expanded(
                      child: Text(
                        'Term 2 Maths · Subject Teacher Scoped',
                        style: TextStyle(fontWeight: FontWeight.w800),
                      ),
                    ),
                    CampusOsStatusBadge(
                      label: state.moderationSubmitted ? 'Moderation Locked' : 'Draft Open',
                      tone: state.moderationSubmitted ? CampusOsBadgeTone.success : CampusOsBadgeTone.warning,
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                ...state.roster.take(5).map(
                      (s) => ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text('${s.rollNumber}. ${s.name}'),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(
                              tooltip: 'Decrease marks',
                              onPressed: state.moderationSubmitted ? null : () => onAdjustScore(s.id, s.marksScore - 1),
                              icon: const Icon(Icons.remove_circle_outline),
                            ),
                            Text('${s.marksScore}/100', style: const TextStyle(fontWeight: FontWeight.w800)),
                            IconButton(
                              tooltip: 'Increase marks',
                              onPressed: state.moderationSubmitted ? null : () => onAdjustScore(s.id, s.marksScore + 1),
                              icon: const Icon(Icons.add_circle_outline),
                            ),
                          ],
                        ),
                      ),
                    ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: state.moderationSubmitted ? null : onSubmitModeration,
                    child: Text(
                      state.moderationSubmitted ? 'Submitted for Moderation Approval' : 'Submit to Moderation Gate',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
