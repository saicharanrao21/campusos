import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'student_models.dart';

const studentQuickTiles = <SchoolOneQuickTile>[
  SchoolOneQuickTile(id: 'profile', label: 'Profile', subtitle: 'Student ID', icon: Icons.person_outline, tone: SchoolOneTone.lavender),
  SchoolOneQuickTile(id: 'calendar', label: 'Events', subtitle: 'School calendar', icon: Icons.event_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'attendance', label: 'Attendance', subtitle: 'Daily record', icon: Icons.calendar_today_outlined, tone: SchoolOneTone.mint),
  SchoolOneQuickTile(id: 'exams', label: 'Exams', subtitle: 'Datesheet & CBT', icon: Icons.menu_book_outlined, tone: SchoolOneTone.lime),
  SchoolOneQuickTile(id: 'results', label: 'Results', subtitle: 'Grade & HPC', icon: Icons.workspace_premium_outlined, tone: SchoolOneTone.yellow),
  SchoolOneQuickTile(id: 'timetable', label: 'Timetable', subtitle: 'Class schedule', icon: Icons.schedule_outlined, tone: SchoolOneTone.sky),
  SchoolOneQuickTile(id: 'homework', label: 'Assignments', subtitle: 'Tasks & quizzes', icon: Icons.edit_note_outlined, tone: SchoolOneTone.peach),
  SchoolOneQuickTile(id: 'transport', label: 'Transport', subtitle: 'Live bus map', icon: Icons.directions_bus_outlined, tone: SchoolOneTone.blue),
  SchoolOneQuickTile(id: 'library', label: 'Library', subtitle: 'Issued books', icon: Icons.local_library_outlined, tone: SchoolOneTone.aqua),
  SchoolOneQuickTile(id: 'canteen', label: 'Canteen', subtitle: 'Wallet & menu', icon: Icons.coffee_outlined, tone: SchoolOneTone.pink),
  SchoolOneQuickTile(id: 'health', label: 'Health', subtitle: 'Wellness record', icon: Icons.favorite_outline, tone: SchoolOneTone.orange),
  SchoolOneQuickTile(id: 'notices', label: 'Notices', subtitle: 'School updates', icon: Icons.campaign_outlined, tone: SchoolOneTone.purple),
];

class StudentDashboardBody extends StatelessWidget {
  const StudentDashboardBody({
    super.key,
    required this.state,
    required this.onTapTile,
    required this.onViewAllEvents,
    required this.onOpenDrawer,
  });

  final StudentPortalState state;
  final ValueChanged<String> onTapTile;
  final VoidCallback onViewAllEvents;
  final VoidCallback onOpenDrawer;

  @override
  Widget build(BuildContext context) {
    final todaySlots = state.timetable.where((t) => t.day == 'Today').toList(growable: false);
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
            tiles: studentQuickTiles,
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
          const SchoolOneSubSectionLabel('My snapshot'),
          SchoolOneStatGrid(
            items: [
              SchoolOneStatItem(
                label: 'Attendance',
                value: '${state.attendancePct.toStringAsFixed(1)}%',
                icon: Icons.event_available_outlined,
                color: SchoolOneColors.green,
                bgColor: SchoolOneColors.greenSoft,
              ),
              SchoolOneStatItem(
                label: 'Open Tasks',
                value: '${state.pendingAssignmentsCount}',
                icon: Icons.assignment_outlined,
                color: SchoolOneColors.amberText,
                bgColor: SchoolOneColors.amberSoft,
              ),
              const SchoolOneStatItem(
                label: 'Overall Score',
                value: '91.5%',
                icon: Icons.workspace_premium_outlined,
                color: SchoolOneColors.brand,
                bgColor: SchoolOneColors.brandSoft,
              ),
              SchoolOneStatItem(
                label: 'Canteen Wallet',
                value: '₹${state.canteenBalance}',
                icon: Icons.account_balance_wallet_outlined,
                color: SchoolOneColors.blue,
                bgColor: SchoolOneColors.blueSoft,
              ),
            ],
          ),
          const SchoolOneSubSectionLabel("Today's Timetable · Class 6B"),
          Card(
            child: Column(
              children: todaySlots
                  .map(
                    (slot) => ListTile(
                      leading: SchoolOneBadge(
                        label: slot.timeRange.split(' ').first,
                        bgColor: slot.isSubstitution ? SchoolOneColors.amberSoft : SchoolOneColors.brandSoft,
                        fgColor: slot.isSubstitution ? SchoolOneColors.amberText : SchoolOneColors.brand,
                      ),
                      title: Text(slot.subject, style: const TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: Text('${slot.room} · ${slot.teacher}'),
                      trailing: slot.isSubstitution ? SchoolOneBadge.warning('Sub') : null,
                    ),
                  )
                  .toList(growable: false),
            ),
          ),
          const SchoolOneSubSectionLabel('Live Bus Summary'),
          Card(
            child: ListTile(
              leading: const CircleAvatar(
                backgroundColor: SchoolOneColors.blueSoft,
                child: Icon(Icons.directions_bus_outlined, color: SchoolOneColors.blue),
              ),
              title: Text('${state.busLabel} · ${state.busRoute}', style: const TextStyle(fontWeight: FontWeight.w800)),
              subtitle: Text('Stop: ${state.busStop} · ${(state.busProgress * 100).round()}% progress'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => onTapTile('transport'),
            ),
          ),
          const SchoolOneSubSectionLabel('Homework Due Soon'),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(state.assignments.first.title, style: const TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(
                    '${state.assignments.first.subject} · ${state.assignments.first.dueLabel}',
                    style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5),
                  ),
                  const SizedBox(height: 10),
                  FilledButton.icon(
                    onPressed: () => onTapTile('homework'),
                    icon: const Icon(Icons.arrow_forward),
                    label: const Text('Open Assignments & Quizzes'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class StudentTimetableScreen extends StatelessWidget {
  const StudentTimetableScreen({super.key, required this.state});
  final StudentPortalState state;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        const SchoolOneSectionHead(title: 'Weekly Schedule'),
        const SizedBox(height: 8),
        ...state.timetable.map(
          (s) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: ListTile(
                leading: SchoolOneBadge(
                  label: s.day,
                  bgColor: s.isSubstitution ? SchoolOneColors.amberSoft : SchoolOneColors.brandSoft,
                  fgColor: s.isSubstitution ? SchoolOneColors.amberText : SchoolOneColors.brand,
                ),
                title: Text(s.subject, style: const TextStyle(fontWeight: FontWeight.w700)),
                subtitle: Text('${s.timeRange} · ${s.room} · ${s.teacher}'),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class StudentTasksScreen extends StatelessWidget {
  const StudentTasksScreen({
    super.key,
    required this.state,
    required this.onSubmitAssignment,
    required this.onLaunchQuiz,
  });

  final StudentPortalState state;
  final ValueChanged<String> onSubmitAssignment;
  final ValueChanged<StudentQuizItem> onLaunchQuiz;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(14),
      children: [
        const SchoolOneSectionHead(title: 'Assignments & Window Locks'),
        const SizedBox(height: 6),
        const SchoolOneRuleNote(text: 'Closed submission windows lock automatically at deadline.'),
        const SizedBox(height: 10),
        ...state.assignments.map(
          (a) => Padding(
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
                        SchoolOneBadge.info(a.subject),
                        if (a.submitted)
                          SchoolOneBadge.success('Submitted')
                        else if (a.windowLocked)
                          SchoolOneBadge.danger('Locked'),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(a.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                    const SizedBox(height: 4),
                    Text(a.dueLabel, style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                    const SizedBox(height: 10),
                    if (a.windowLocked)
                      const FilledButton(
                        onPressed: null,
                        child: Text('Window Locked'),
                      )
                    else if (!a.submitted)
                      FilledButton.icon(
                        onPressed: () => onSubmitAssignment(a.id),
                        icon: const Icon(Icons.upload_file_outlined),
                        label: const Text('Submit Assignment'),
                      )
                    else
                      Text(
                        a.submissionNote ?? 'Verified & queued',
                        style: const TextStyle(color: SchoolOneColors.greenText, fontWeight: FontWeight.w700),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SchoolOneSubSectionLabel('CBT Practice & Timed Quizzes'),
        ...state.quizzes.map(
          (q) => Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(q.title, style: const TextStyle(fontWeight: FontWeight.w800)),
                          const SizedBox(height: 4),
                          Text('${q.subject} · ${q.questionCount} Qs · ${q.durationMinutes} mins', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                          if (q.lastScorePct != null)
                            Padding(
                              padding: const EdgeInsets.only(top: 4),
                              child: Text(
                                'Last Attempt Score: ${q.lastScorePct}%',
                                style: const TextStyle(color: SchoolOneColors.greenText, fontWeight: FontWeight.w700),
                              ),
                            ),
                        ],
                      ),
                    ),
                    FilledButton(
                      onPressed: q.windowLocked ? null : () => onLaunchQuiz(q),
                      child: Text(q.windowLocked ? 'Locked' : 'Start Quiz'),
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

class StudentResultsScreen extends StatelessWidget {
  const StudentResultsScreen({super.key, required this.state});
  final StudentPortalState state;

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
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('Published Exam Results & NEP HPC', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                          Text('${state.studentName} · ${state.classSection}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                        ],
                      ),
                    ),
                    SchoolOneBadge.success('91.5% · Distinction'),
                  ],
                ),
                const Divider(height: 22),
                ...state.publishedResults.map(
                  (r) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      children: [
                        Expanded(child: Text(r.$1, style: const TextStyle(fontWeight: FontWeight.w600))),
                        Text(r.$2, style: const TextStyle(fontWeight: FontWeight.w800)),
                        const SizedBox(width: 8),
                        SchoolOneBadge.info(r.$3),
                      ],
                    ),
                  ),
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
                const Text('NEP 2020 Holistic Progress Competencies', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: state.hpcTags.map(SchoolOneBadge.success).toList(growable: false),
                ),
                const SizedBox(height: 10),
                const SchoolOneRuleNote(
                  text: 'Only moderation-approved report cards appear here.',
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
