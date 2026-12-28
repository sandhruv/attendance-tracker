# API reference

Base path: `/api/v1`. Interactive docs: `/docs`; OpenAPI: `/openapi.json`. Protected requests use `Authorization: Bearer <access_token>`. Time values must be ISO-8601 with an explicit timezone. Errors use FastAPI's JSON `detail` shape.

## Authentication

| Method / path | Access | Purpose |
|---|---|---|
| `POST /auth/login` | Public, 10 requests/minute/IP | Login; generic 401 on invalid credentials |
| `POST /auth/refresh` | Refresh token body | Rotate refresh token and issue access JWT |
| `POST /auth/logout` | Refresh token body | Revoke that refresh token |
| `GET /auth/me` | Any authenticated role | Return public user profile |

`POST /auth/login` body: `{"email":"employee@example.com","password":"..."}`. Response contains `access_token`, `refresh_token`, `token_type`, `expires_in`, and public `user` (`id`, `name`, `email`, `role`). Password hashes are never returned.

## Employee attendance

| Method / path | Role | Purpose |
|---|---|---|
| `POST /attendance/check-in` | Employee | Create session and first location atomically |
| `GET /attendance/current` | Employee | Most recent attendance session or `null` |
| `GET /attendance/history` | Employee | Own sessions; `page`, `page_size` (max 100), optional ISO `start_date`/`end_date` |
| `POST /attendance/ping` | Employee | Add one location to an active owned session |
| `POST /attendance/pings/batch` | Employee | Idempotent upload of up to configured 100 points |
| `POST /attendance/check-out` | Employee | Add final location and close an owned active session atomically |

Check-in body (the sample is illustrative; clients must send their actual captured GPS values):

```json
{
  "client_event_id": "UUID",
  "latitude": 12.9716,
  "longitude": 77.5946,
  "accuracy": 8.5,
  "timestamp": "2026-12-28T09:00:00Z",
  "is_mocked": false,
  "provider": "fused",
  "event_type": "check_in"
}
```

Check-out body includes the location fields above, `event_type: "check_out"`, and `session_id`. Batch body is `{"session_id":"UUID","locations":[<location event>...]}`. It returns received/inserted/duplicate/rejected counts plus one status per event. Rejected event IDs are not marked synced on device. Captures beyond a completed session's check-out time are rejected; delayed events captured before check-out can still sync.

`client_event_id` must remain unchanged across retries. A duplicate matching event is idempotent. Different check-ins while a shift is active return 409. Mocked, inaccurate, stale check-in/check-out, out-of-range, future, or invalid-time events return a validation error.

## HR

| Method / path | Role | Purpose |
|---|---|---|
| `GET /hr/active-employees` | HR | Searchable/paginated active employee directory and latest state/location |
| `GET /hr/employee-route/{employee_id}?date=YYYY-MM-DD` | HR | Recorded points for every session overlapping the business-local day |
| `GET /hr/attendance-summary` | HR | Paginated attendance rows; optional `start_date`, `end_date`, `employee_id`, `status` |
| `GET /hr/attendance-export` | HR | CSV download with formula-injection mitigation and same filters |

The selected route date uses `BUSINESS_TIMEZONE` (default `Asia/Kolkata`) and includes overnight sessions overlapping that date. Route pagination uses `page` and `page_size` (up to 5000 points per session page). Map lines connect collected points and do not necessarily trace roads. Old location values are marked stale based on `LOCATION_STALE_THRESHOLD_MINUTES`.

## Health

`GET /health` reports application/database readiness. A database failure returns HTTP 503 without leaking connection details.

## Status codes

Expected statuses include 200, 201, 204, 401, 403, 404, 409, 422, 429, and 503. API clients must not blindly retry non-idempotent operations; use the same event UUID when retrying attendance/location operations.

## Example

```powershell
curl.exe -X POST http://localhost:8000/api/v1/auth/login `
  -H "Content-Type: application/json" `
  -d "{\"email\":\"employee@example.com\",\"password\":\"YOUR_LOCAL_PASSWORD\"}"
```
