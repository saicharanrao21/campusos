# Parent app UI specification

## Product promise
A parent should understand each child's school day, attendance, fees, notices and requests in a few taps.

## Navigation
Bottom navigation: Home, Children, Messages, Payments, More. Child switcher remains visible when multiple children are linked.

## Core screens
1. Sign in / OTP / device session.
2. Home: selected child, today's attendance, timetable highlights, homework due, notices, next fee due, transport status where permitted.
3. Child switcher: all linked children with school/campus/class labels; no cross-family lookup.
4. Attendance: monthly calendar, present/absent/late, correction request where allowed.
5. Fees: invoice list, due breakdown, pay action, payment pending/success/failure, downloadable receipt.
6. Academics: timetable, homework, assignments, results/report cards, progress.
7. Communication: school notices, class messages, read acknowledgements, preferences and consent.
8. Requests: leave, pickup authorization, certificates, transfer/other school forms as enabled.
9. Transport: assigned route, trip status and safe boarding events if enabled.
10. Profile/settings: guardians, language, notification preferences, privacy and logout.

## UX rules
Prioritize child safety and clarity. Payments must show fee head, amount, convenience charges if any, gateway status and receipt reference. Never show a payment success until verified by server. Show offline/read-only freshness clearly.
