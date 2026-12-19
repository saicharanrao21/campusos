# CampusOS Mobile — Release Preparation Guide (`parent_app`, `student_app`, `teacher_app`, `driver_app`)

## Primary Ship Targets (4 Standalone Apps)
| App | Folder | Android Package ID | Release Auth Gate |
| --- | --- | --- | --- |
| CampusOS Parent | `mobile/apps/parent_app` | `com.campusos.campusos_parent_app` | `SchoolOneReleaseAuthGate` (`!kDebugMode`) |
| CampusOS Student | `mobile/apps/student_app` | `com.campusos.campusos_student_app` | `SchoolOneReleaseAuthGate` (`!kDebugMode`) |
| CampusOS Teacher | `mobile/apps/teacher_app` | `com.campusos.campusos_teacher_app` | `SchoolOneReleaseAuthGate` (`!kDebugMode`) |
| CampusOS Driver | `mobile/apps/driver_app` | `com.campusos.campusos_driver_app` | `SchoolOneReleaseAuthGate` (`!kDebugMode`) |

- `mobile/apps/admin_app`: retained temporarily while migrating office workflows to `/workspaces` and Web ERP modules.
- `mobile/apps/company_app`: **archived** (`ARCHIVED.md`); consolidated in Web `/super-admin`.

## Release Security Guarantees
- `!kDebugMode` automatically hides demo/local preview state and enforces live authentication via `SchoolOneReleaseAuthGate`.
- `SchoolOneRoleLoginScreen` hides demo role cards when `!kDebugMode` unless explicitly built with `--dart-define=CAMPUSOS_ALLOW_DEMO_LOGIN=true`.
- `SecureTokenVault` stores both `accessToken` and `refreshToken` in OS Keystore / Keychain (`flutter_secure_storage`) with automatic `401` refresh retry, `logout()` revocation, and `EncryptedKeyValueQueueStore` TTL/logout wipe.

## Pre-Store Signing Checklist (External Gate)
1. Provision production upload keystores (`key.properties`) — do **not** commit `.jks` files or passwords.
2. Build signed Play Store bundles:
   ```powershell
   flutter build appbundle --release --dart-define=CAMPUSOS_API_BASE=https://api.your-school.in/api/v1
   ```
3. Generate and sign iOS runners (`ios/`) on a macOS/Xcode runner with Apple Developer certificates & APNs key.
4. Enable certificate pinning / network security config for production API domain prior to Play Store / App Store submission.
