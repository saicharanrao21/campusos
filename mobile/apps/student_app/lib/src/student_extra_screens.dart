import 'package:campusos_design/campusos_design.dart';
import 'package:flutter/material.dart';

import 'student_models.dart';

class StudentModuleScreen extends StatelessWidget {
  const StudentModuleScreen({
    super.key,
    required this.screenId,
    required this.state,
    required this.onLaunchQuiz,
    required this.onOpenSignIn,
  });

  final String screenId;
  final StudentPortalState state;
  final ValueChanged<StudentQuizItem> onLaunchQuiz;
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
                      SchoolOneAvatar(name: state.studentName, size: 54),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(state.studentName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                            Text('${state.classSection} · Roll ${state.rollNo} · ${state.admissionNo}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const Divider(height: 22),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [SchoolOneQrMatrix(seed: state.admissionNo, size: 96)],
                  ),
                  const SizedBox(height: 10),
                  Center(child: SchoolOneBadge.info('Student ID Pass · ${state.admissionNo}')),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: onOpenSignIn,
                    icon: const Icon(Icons.login_outlined),
                    label: const Text('Connect CampusOS Account'),
                  ),
                ],
              ),
            ),
          ),
        if (screenId == 'transport')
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
                            Text('${state.busLabel} · ${state.busRoute}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
                            Text('Driver ${state.driverName} · Stop: ${state.busStop}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                          ],
                        ),
                      ),
                      SchoolOneBadge.warning('On the way'),
                    ],
                  ),
                  const SizedBox(height: 12),
                  SchoolOneBusMap(
                    busLabel: state.busLabel,
                    stops: StudentPortalState.routeStops,
                    progress: state.busProgress,
                    highlightStopId: state.busStopId,
                  ),
                  const SizedBox(height: 10),
                  const SchoolOneRuleNote(text: 'Bus passed Rose Avenue at 07:15. Heading to City Mall.'),
                ],
              ),
            ),
          ),
        if (screenId == 'attendance')
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('${state.attendancePct.toStringAsFixed(1)}% Present · ${state.classSection}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                  const SizedBox(height: 10),
                  SchoolOneProgressBar(value: state.attendancePct / 100),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: state.attendanceDays.map((d) {
                      final (bg, fg) = d.$2 == 'P'
                          ? (const Color(0xFFDCFCE7), const Color(0xFF15803D))
                          : (const Color(0xFFFEE2E2), const Color(0xFFB91C1C));
                      return Container(
                        width: 38,
                        padding: const EdgeInsets.symmetric(vertical: 5),
                        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
                        child: Column(
                          children: [
                            Text(d.$1, style: TextStyle(fontSize: 9.5, color: fg)),
                            Text(d.$2, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: fg)),
                          ],
                        ),
                      );
                    }).toList(growable: false),
                  ),
                ],
              ),
            ),
          ),
        if (screenId == 'courses')
          ...state.courses.map(
            (c) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(child: Text(c.$1, style: const TextStyle(fontWeight: FontWeight.w800))),
                          SchoolOneBadge.info('${(c.$2 * 100).round()}%'),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(c.$3, style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                      const SizedBox(height: 8),
                      SchoolOneProgressBar(value: c.$2),
                    ],
                  ),
                ),
              ),
            ),
          ),
        if (screenId == 'liveclasses')
          ...state.liveClasses.map(
            (lc) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: Icon(
                    Icons.videocam_outlined,
                    color: lc.$5 ? SchoolOneColors.red : SchoolOneColors.brand,
                  ),
                  title: Text(lc.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${lc.$1} · ${lc.$3} · ${lc.$4}'),
                  trailing: lc.$5 ? SchoolOneBadge.danger('Live') : SchoolOneBadge.info('Soon'),
                ),
              ),
            ),
          ),
        if (screenId == 'syllabus')
          ...state.syllabus.map(
            (s) => Padding(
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
                          Text(s.$1, style: const TextStyle(fontWeight: FontWeight.w800)),
                          Text('${(s.$2 * 100).round()}%', style: const TextStyle(fontWeight: FontWeight.w800)),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('Current: ${s.$3}', style: const TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                      const SizedBox(height: 8),
                      SchoolOneProgressBar(value: s.$2),
                    ],
                  ),
                ),
              ),
            ),
          ),
        if (screenId == 'exams' || screenId == 'cbt') ...[
          const Card(
            child: Column(
              children: [
                ListTile(
                  leading: Icon(Icons.assignment_outlined, color: SchoolOneColors.brand),
                  title: Text('Unit Test 2 — Mathematics', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('26 Dec 2026 · 09:00 AM · Hall A'),
                ),
                ListTile(
                  leading: Icon(Icons.assignment_outlined, color: SchoolOneColors.brand),
                  title: Text('Unit Test 2 — Science', style: TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('28 Dec 2026 · 09:00 AM · Hall A'),
                ),
              ],
            ),
          ),
          const SchoolOneSubSectionLabel('Online Exams (CBT)'),
          ...state.quizzes.map(
            (q) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  title: Text(q.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${q.subject} · ${q.questionCount} Qs · ${q.durationMinutes} mins'),
                  trailing: FilledButton(
                    onPressed: q.windowLocked ? null : () => onLaunchQuiz(q),
                    child: Text(q.windowLocked ? 'Locked' : 'Start Quiz'),
                  ),
                ),
              ),
            ),
          ),
        ],
        if (screenId == 'library')
          ...state.libraryLoans.map(
            (l) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: const Icon(Icons.local_library_outlined, color: SchoolOneColors.blue),
                  title: Text(l.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(l.$2),
                  trailing: l.$3 == 'Issued' ? SchoolOneBadge.warning(l.$3) : SchoolOneBadge.success(l.$3),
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
                  const Text('Wallet Balance', style: TextStyle(color: SchoolOneColors.muted)),
                  const SizedBox(height: 4),
                  Text('₹${state.canteenBalance}', style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  const Text('Ask your parent to top up via the Parent Portal.', style: TextStyle(color: SchoolOneColors.muted, fontSize: 12.5)),
                ],
              ),
            ),
          ),
          const SchoolOneSubSectionLabel("Today's Menu"),
          const Card(
            child: Column(
              children: [
                ListTile(title: Text('Veg Pulao & Curd'), subtitle: Text('Lunch · 12:30 PM'), trailing: Text('₹60', style: TextStyle(fontWeight: FontWeight.w800))),
                ListTile(title: Text('Masala Dosa'), subtitle: Text('Morning Break'), trailing: Text('₹45', style: TextStyle(fontWeight: FontWeight.w800))),
                ListTile(title: Text('Fresh Fruit Bowl'), subtitle: Text('Healthy Pick'), trailing: Text('₹35', style: TextStyle(fontWeight: FontWeight.w800))),
              ],
            ),
          ),
        ],
        if (screenId == 'health')
          ...state.healthNotes.map(
            (h) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: const Icon(Icons.favorite_outline, color: SchoolOneColors.red),
                  title: Text(h.$1, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(h.$2),
                  trailing: Text(h.$3, style: const TextStyle(color: SchoolOneColors.muted, fontSize: 11.5)),
                ),
              ),
            ),
          ),
        if (screenId == 'behaviour')
          ...state.behaviourRemarks.map(
            (b) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: const Icon(Icons.star_outline_rounded, color: SchoolOneColors.amberBright),
                  title: Text(b.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${b.$1} · ${b.$3}'),
                ),
              ),
            ),
          ),
        if (screenId == 'notices' || screenId == 'calendar') ...[
          const SchoolOneSectionHead(title: 'Upcoming Events'),
          const SizedBox(height: 8),
          SchoolOneEventsCard(events: state.events, onViewAll: () {}),
          const SchoolOneSubSectionLabel('School Circulars'),
          ...state.notices.map(
            (n) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Card(
                child: ListTile(
                  leading: SchoolOneBadge.info(n.$1),
                  title: Text(n.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${n.$3} · ${n.$4}'),
                ),
              ),
            ),
          ),
        ],
      ],
    );
  }
}
