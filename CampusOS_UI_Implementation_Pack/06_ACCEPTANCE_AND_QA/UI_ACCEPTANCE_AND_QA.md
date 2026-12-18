# UI completion acceptance and QA gates

## Web
- All existing 25 routes load directly and via navigation.
- No console errors, hydration errors, broken links or dead controls.
- All tabs/subviews are reachable; browser back/forward works.
- Desktop 1440x900, tablet 768x1024, mobile 390x844 visual checks.
- Tables, forms, dialogs and charts have loading/empty/error/offline/permission states.
- Keyboard-only navigation and screen reader names work.
- WCAG 2.2 AA contrast and focus behavior checked.
- All visible data is API-backed or explicitly identified as sample/demo data.

## Flutter (each of 4 apps)
- `flutter analyze` clean (or documented baseline exceptions).
- Unit/widget tests for navigation, state, permissions, validation and offline states.
- Android emulator and iOS simulator build where toolchain exists.
- Device screenshots for key flows; responsive web screenshots do not count.
- Dynamic text scaling, TalkBack/VoiceOver semantics, safe areas and platform back behavior.
- Offline queue persistence across force-close/restart; duplicate event and conflict tests.

## Security/permissions
- Validate route and action visibility for representative roles.
- Verify API denies unauthorized actions even if UI is manipulated.
- Verify parent multi-child access only to linked children.
- Verify teacher class/subject scope and driver assigned-trip scope.
- Verify no sensitive information in logs, notifications or recent activity.

## Evidence
For each screen provide route/app, viewport/device, role, seed scenario, screenshot, test name/result, API endpoint(s), permission key(s), and commit hash. Mark incomplete or blocked honestly; never call a visual-only page complete.
