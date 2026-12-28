# Security notes

## Implemented

- Argon2 password hashing; generic login failures; per-IP login rate limit.
- Short-lived HS256 access JWTs. Refresh tokens are random, persisted as SHA-256 hashes, rotated on refresh, and revocable.
- Backend authorization dependencies and employee ownership checks. HR routes require HR role on every request.
- Password hashes and tokens are excluded from public response schemas.
- Database credentials are configured only for FastAPI; mobile does not connect directly to PostgreSQL.
- Mobile credentials are stored through `react-native-keychain`; the native background sync worker receives credentials through Android encrypted shared preferences.
- Location coordinates, time, accuracy, and event IDs are validated; impossible reported speed is flagged for human review, not automatic accusation.
- CSV cells with spreadsheet formula-leading characters are prefixed to mitigate formula injection.
- Location points are captured only during an active shift, with a persistent foreground-service notification.

## Important limitations before production

- No multi-organization tenant isolation exists. HR accounts in this starter can access all employee records in the database.
- JWT access tokens are not revoked immediately on logout; their maximum default lifetime is 15 minutes. Refresh tokens are revoked.
- Login throttling is in-memory/per-IP and does not provide distributed rate limits across API workers.
- This implementation has no organization-specific audit log, access review, account recovery, admin provisioning API, retention/deletion workflow, or production secret-management integration.
- Mock-location APIs and server plausibility checks are best-effort. They cannot guarantee physical location on rooted or compromised devices and should not be used as sole grounds for disciplinary decisions.
- Review background-location policy, consent/legal basis, employment regulations, retention, access logging, and Play Store policy with qualified privacy/security owners.

Use HTTPS in production, rotate `JWT_SECRET_KEY` and database passwords, configure least-privilege infrastructure, and do not use demo seeds or debug signing for production.
