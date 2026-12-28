# Architecture

```mermaid
flowchart TD
  App[One React Native Android app] --> Login[Common login]
  Login --> API[FastAPI HTTPS API]
  API --> Auth{Verified backend role}
  Auth --> Employee[Employee navigation]
  Auth --> HR[HR navigation]
  API --> ORM[SQLAlchemy 2]
  ORM --> DB[(Supabase PostgreSQL)]
  Employee --> Bridge[Kotlin native bridge]
  Bridge --> Service[Location foreground service]
  Service --> Fused[Fused Location Provider]
  Service --> Queue[(SQLite durable queue)]
  Queue --> Worker[WorkManager, network constrained]
  Worker --> API
  HR --> HRAPI[Authorized HR endpoints]
  HRAPI --> Routes[Captured route points]
  Routes --> Map[React Native Maps]
```

## Identity and navigation

The app posts credentials to `/api/v1/auth/login`. The backend returns a short-lived access JWT, a random refresh token, and a public user record. The refresh token is stored hashed in the backend and encrypted with Android Keystore-backed storage on device. Navigation is selected only from the verified backend `user.role`; an unknown role receives no privileged route.

Every protected endpoint checks the bearer token and role. Employee endpoints use identity from the token rather than a client-supplied employee ID. HR routes have an independent HR dependency. The backend currently has no organization identifier or tenant isolation.

## Location lifecycle

An employee taps check-in while the app is visible. The client requests location and notification permission, obtains a fused location fix, and asks FastAPI to create the attendance session and first location in one transaction. Only after a server-confirmed session ID exists does Kotlin start the foreground service and persistent notification.

The service writes captured coordinates, timestamps, accuracy, mock flag, event type, and stable event ID into a local SQLite queue. Network-constrained WorkManager syncs queued events in batches; retries use WorkManager backoff. The React Native client can also sync while active. Server idempotency is keyed by `client_event_id`; only acknowledged IDs are marked synced. Offline check-in itself is intentionally unsupported, and the UI does not claim that a server-unconfirmed operation succeeded.

At check-out, the client obtains a final fix, posts it with the check-out operation, and stops tracking after confirmation. A failed request leaves the shift active and tracking running so the user can retry; this build does not yet queue an offline check-out operation.

## Why native tracking

JavaScript timers are not reliable after the app is backgrounded or its process is killed. Android's foreground service uses `FusedLocationProviderClient`; SQLite and WorkManager keep queued data durable and allow deferred upload. Android still controls exact delivery cadence, process survival, and permission policy. The requested five-minute interval is a best-effort target, not a guarantee.

## Database and timestamps

FastAPI is the only mobile-facing database client. SQLAlchemy persists records in PostgreSQL (Supabase in production); SQLite is for local development and tests. Alembic migrations own the schema. `timestamp` means device capture time; `received_at` means server ingestion time, which is essential for offline ordering and freshness reporting.

Retries are expected on mobile networks, so attendance events and location pings use stable client event IDs. Duplicate events return the original persisted result rather than creating duplicate records.

## HR maps

The HR API returns only captured points. Map polylines visually connect points; they are not road-matched paths and do not establish that the employee traveled along a particular road. HR results and route points require HR authorization.
