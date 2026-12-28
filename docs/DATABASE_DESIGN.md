# Database design

All IDs are UUIDs; server times are timezone-aware UTC. The migration is managed by Alembic. PostgreSQL uses a partial unique index to ensure one `checked_in` session per employee. SQLite supports the same partial index for development; SQLite does not provide production-grade PostgreSQL concurrency semantics.

```mermaid
erDiagram
  USERS ||--o{ ATTENDANCE_SESSIONS : owns
  USERS ||--o{ LOCATION_LOGS : records
  ATTENDANCE_SESSIONS ||--o{ LOCATION_LOGS : contains
  USERS ||--o{ REFRESH_TOKENS : receives
  USERS {
    uuid id PK
    string name
    string email UK
    string password_hash
    enum role
    boolean is_active
    datetime created_at
    datetime updated_at
  }
  ATTENDANCE_SESSIONS {
    uuid id PK
    uuid user_id FK
    datetime check_in_time
    datetime check_out_time
    enum status
    datetime created_at
    datetime updated_at
  }
  LOCATION_LOGS {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
    float latitude
    float longitude
    datetime timestamp
    datetime received_at
    boolean is_mocked
    float accuracy
    enum event_type
    uuid client_event_id UK
    boolean suspicious
  }
  REFRESH_TOKENS {
    uuid id PK
    uuid user_id FK
    string token_hash UK
    datetime expires_at
    datetime revoked_at
    datetime created_at
  }
```

`location_logs` indexes include `(user_id, timestamp)` and `(session_id, timestamp)`; `client_event_id` is unique for retry idempotency. Coordinates and accuracy have database checks as well as request validation. Attendance check-in and check-out update the session and insert the corresponding location within one transaction. Refresh token values are random, stored by SHA-256 hash in the DB, and rotated.

The schema does not contain `organization_id`; no tenant-isolation claim is made. Apply new schema changes through new Alembic revisions; do not make manual production schema changes.
