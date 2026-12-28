# Testing

## Automated coverage in the repository

Backend pytest cases cover valid/generic login behavior, refresh rotation/revocation, role denial, check-in idempotency and duplicate-active rejection, mocked/invalid coordinates, check-out idempotency, mixed batch sync outcomes, delayed sync after check-out, ownership, HR route/list/CSV access, CSV formula mitigation, and unauthenticated access.

Mobile Jest cases cover durable queue empty behavior and marking only event IDs acknowledged by the batch API. TypeScript, lint, and Jest commands are listed in the root README.

## Verification state

Mobile TypeScript, Jest, lint, dependency audit (`npm audit --omit=dev`), React Native autolinking, and a production Android JS bundle completed successfully. Backend dependencies, migrations, and pytest were not executed because Python environment configuration is unavailable for this workspace. Android Gradle assembly was attempted and stopped because the configured Android SDK directory does not exist; no APK, emulator validation, or physical-device test has been completed. Do not interpret a successful JS bundle as a successful native Android build or GPS test.

Record actual command output and environment after running the checks. PostgreSQL integration tests are still required for concurrency behavior; SQLite tests alone cannot establish partial-index/locking behavior under production load.

## Manual device test plan

Test employee/HR credentials, location and notification permission flows, approximate/precise location, GPS disabled, mock-location indication, screen lock/background, app process death, connectivity loss/restore, delayed WorkManager sync, refresh-token expiry, check-in/check-out lifecycle, employee-vs-HR authorization, map key restrictions, and device battery use. Verify tracking stops only after confirmed checkout and that failed/unsynced records remain durable.
