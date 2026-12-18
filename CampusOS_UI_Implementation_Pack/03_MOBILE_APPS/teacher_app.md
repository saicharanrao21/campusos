# Teacher app UI specification

## Product promise
A teacher can complete attendance, teaching and assessment tasks quickly, even with unreliable connectivity.

## Navigation
Bottom navigation: Today, Classes, Attendance, Tasks, More.

## Core screens
1. Sign in, assigned campus and role scope.
2. Today: timetable, substitutions, pending attendance, assignments to review, urgent notices.
3. My classes: only assigned sections/subjects; roster and student quick view scoped to assignment.
4. Attendance: select class/session, roster with large present/absent/late controls, bulk mark with review, save locally, sync queue, conflict state.
5. Timetable: day/week, room and substitutions.
6. Lesson plans/curriculum: topic, outcomes, resources and completion.
7. Homework/assignments: create, assign, review submissions, feedback and return.
8. Exams/marks: assigned subject/class, marks entry, draft save, validation, moderation/publish status.
9. Parent communication: approved class/assigned-parent messaging with templates and policy guardrails.
10. Leave/profile: requests, attendance, CPD and settings.

## UX rules
Optimize attendance for one-handed use and a target workflow of 40 students in under 30 seconds, subject to real-device measurement. Offline entries must survive app restart, show queue state and resolve server conflicts explicitly. Do not silently overwrite.
