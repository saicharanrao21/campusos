import 'package:campusos_design/campusos_design.dart';
import 'package:campusos_l10n/campusos_l10n.dart';
import 'package:flutter/material.dart';

import 'student_models.dart';

class StudentHomeTab extends StatelessWidget {
  const StudentHomeTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onJumpTab,
  });

  final StudentPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<int> onJumpTab;

  @override
  Widget build(BuildContext context) {
    final todaySlots = state.timetable.where((t) => t.day == 'Today').toList(growable: false);

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        CampusOsHeroCard(
          title: 'Welcome back, ${state.studentName}',
          subtitle: "Today's Timetable · ${state.classSection} · ${state.admissionNo}",
          trailingChip: CampusOsStatusBadge(
            label: '${state.attendancePct.toStringAsFixed(1)}% Present',
            tone: CampusOsBadgeTone.success,
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            Expanded(
              child: CampusOsKpiCard(
                title: 'Open Tasks',
                value: '${state.pendingAssignmentsCount}',
                semanticsLabel: '${state.pendingAssignmentsCount} open tasks due',
              ),
            ),
            const SizedBox(width: 8),
            const Expanded(
              child: CampusOsKpiCard(
                title: 'Overall Score',
                value: '91.5%',
                semanticsLabel: 'Published average 91.5 percent',
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CampusOsKpiCard(
                title: 'Library',
                value: '${state.libraryLoans.length} books',
                semanticsLabel: '${state.libraryLoans.length} library records',
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        CampusOsSectionHeader(
          title: "Today's Timetable · ${state.classSection}",
          trailing: TextButton(
            onPressed: () => onJumpTab(1),
            child: const Text('Full Schedule'),
          ),
        ),
        const SizedBox(height: 8),
        ...todaySlots.map(
          (slot) => Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    SizedBox(
                      width: 100,
                      child: Text(
                        slot.timeRange,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                      ),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(slot.subject, style: const TextStyle(fontWeight: FontWeight.w700)),
                          Text('${slot.room} · ${slot.teacher}'),
                        ],
                      ),
                    ),
                    if (slot.isSubstitution)
                      const CampusOsStatusBadge(label: 'Sub', tone: CampusOsBadgeTone.warning),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        CampusOsSectionHeader(
          title: 'Upcoming Homework & Quizzes',
          trailing: TextButton(
            onPressed: () => onJumpTab(2),
            child: Text(strings.tasksLabel),
          ),
        ),
        const SizedBox(height: 8),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  state.assignments.first.title,
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text('${state.assignments.first.subject} · ${state.assignments.first.dueLabel}'),
                const SizedBox(height: 10),
                FilledButton.icon(
                  onPressed: () => onJumpTab(2),
                  icon: const Icon(Icons.arrow_forward),
                  label: Text('Open ${strings.tasksLabel}'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class StudentClassesTab extends StatefulWidget {
  const StudentClassesTab({super.key, required this.state});

  final StudentPortalState state;

  @override
  State<StudentClassesTab> createState() => _StudentClassesTabState();
}

class _StudentClassesTabState extends State<StudentClassesTab> {
  int _segment = 0;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        SegmentedButton<int>(
          segments: const [
            ButtonSegment(value: 0, label: Text('Weekly Schedule')),
            ButtonSegment(value: 1, label: Text('Courses & Live')),
          ],
          selected: {_segment},
          onSelectionChanged: (v) => setState(() => _segment = v.first),
        ),
        const SizedBox(height: 16),
        if (_segment == 0)
          ...widget.state.timetable.map(
            (s) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: CampusOsStatusBadge(
                    label: s.day,
                    tone: s.isSubstitution ? CampusOsBadgeTone.warning : CampusOsBadgeTone.neutral,
                  ),
                  title: Text(s.subject),
                  subtitle: Text('${s.timeRange} · ${s.room} · ${s.teacher}'),
                ),
              ),
            ),
          )
        else
          ...widget.state.courses.map(
            (c) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(c.$1, style: Theme.of(context).textTheme.titleMedium),
                      const SizedBox(height: 4),
                      Text('${c.$2} · ${c.$3}'),
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: () {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Opened learning unit for ${c.$1}')),
                          );
                        },
                        icon: const Icon(Icons.play_circle_outline),
                        label: const Text('Open Resources & Live Room'),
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

class StudentTasksTab extends StatelessWidget {
  const StudentTasksTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onSubmitAssignment,
    required this.onLaunchQuiz,
  });

  final StudentPortalState state;
  final CampusOsStrings strings;
  final ValueChanged<String> onSubmitAssignment;
  final ValueChanged<StudentQuizItem> onLaunchQuiz;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const CampusOsSectionHeader(
          title: 'Assignments & Window Locks',
          subtitle: 'Closed submission windows lock automatically at deadline.',
        ),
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
                        CampusOsStatusBadge(
                          label: a.subject,
                          tone: CampusOsBadgeTone.neutral,
                        ),
                        if (a.submitted)
                          const CampusOsStatusBadge(
                            label: 'Submitted',
                            tone: CampusOsBadgeTone.success,
                          )
                        else if (a.windowLocked)
                          const CampusOsStatusBadge(
                            label: 'Locked',
                            tone: CampusOsBadgeTone.danger,
                          ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(a.title, style: Theme.of(context).textTheme.titleMedium),
                    const SizedBox(height: 4),
                    Text(a.dueLabel),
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
                        style: const TextStyle(color: CampusOsColors.successText, fontWeight: FontWeight.w600),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        const CampusOsSectionHeader(
          title: 'CBT Practice & Timed Quizzes',
          subtitle: 'Pre-flight rule check and proctored window isolation.',
        ),
        const SizedBox(height: 10),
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
                          Text(q.title, style: Theme.of(context).textTheme.titleMedium),
                          const SizedBox(height: 4),
                          Text('${q.subject} · ${q.questionCount} Qs · ${q.durationMinutes} mins'),
                          if (q.lastScorePct != null)
                            Text(
                              'Last Attempt Score: ${q.lastScorePct}%',
                              style: const TextStyle(color: CampusOsColors.successText, fontWeight: FontWeight.w700),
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

class StudentResultsTab extends StatelessWidget {
  const StudentResultsTab({super.key, required this.state});

  final StudentPortalState state;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const CampusOsHeroCard(
          title: 'Published Exam Results & NEP HPC',
          subtitle: 'Only moderation-approved report cards appear here.',
          trailingChip: CampusOsStatusBadge(
            label: '91.5% · Distinction',
            tone: CampusOsBadgeTone.success,
          ),
        ),
        const SizedBox(height: 14),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Subject-Wise Scores', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 10),
                ...state.publishedResults.map(
                  (r) => Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(child: Text(r.$1)),
                        Text('${r.$2} · ${r.$3}', style: const TextStyle(fontWeight: FontWeight.w700)),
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
                Text('NEP 2020 Holistic Progress Competencies', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: state.hpcTags
                      .map((t) => CampusOsStatusBadge(label: t, tone: CampusOsBadgeTone.success))
                      .toList(growable: false),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Self-Reflection: Enjoyed solving algebraic geometry problems cleanly in group labs.',
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class StudentProfileTab extends StatelessWidget {
  const StudentProfileTab({
    super.key,
    required this.state,
    required this.strings,
    required this.onLocaleChange,
    required this.onOfflineToggle,
    required this.onOpenSignIn,
  });

  final StudentPortalState state;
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
                Text('${state.studentName} · ${state.classSection}', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 4),
                Text('Admission No: ${state.admissionNo} · Attendance: ${state.attendancePct}%'),
                const SizedBox(height: 10),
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
                Text('Library Loans & Returns', style: Theme.of(context).textTheme.titleMedium),
                const SizedBox(height: 8),
                ...state.libraryLoans.map(
                  (l) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(l.$1),
                    subtitle: Text(l.$2),
                    trailing: CampusOsStatusBadge(
                      label: l.$3,
                      tone: l.$3 == 'Issued' ? CampusOsBadgeTone.warning : CampusOsBadgeTone.success,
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
                  title: const Text('Offline Study Preview'),
                  subtitle: const Text('Simulates cached timetable & materials'),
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
