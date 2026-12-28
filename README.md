# AttendTrack

AttendTrack is a single Android app for employee attendance and HR review. The mobile app uses a shared sign-in screen; the signed-in user's backend role selects employee or HR navigation. The FastAPI backend owns identity, authorization, attendance records, and location history.

## What is in this workspace

- `backend/`: FastAPI, SQLAlchemy 2, JWT access tokens, rotating hashed refresh tokens, Alembic migration, employee attendance APIs, HR search/route/report APIs, seed script, and API tests.
- `mobile/`: React Native Community CLI app with employee and HR screens, secure token storage, API refresh handling, native Android foreground location service, SQLite-backed location queue, and WorkManager batch sync.
- `docker-compose.yml`: local PostgreSQL plus API service. Supabase is configured by `DATABASE_URL` for production.
- `docs/`: setup, API, database, privacy, security, and build notes.

This is a working starter implementation, not a production-certified workforce-monitoring product. Read [Testing](docs/TESTING.md) and [Known limitations](docs/SECURITY.md) before deploying. In particular, this checkout has not been built or tested on a physical Android device, and E: currently has no Android SDK installation available to compile an APK.

## Backend quick start (Windows PowerShell)

```powershell
cd E:\AttendTrack\backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
Copy-Item .env.example .env
# Set JWT_SECRET_KEY to a fresh random value and configure DATABASE_URL.
alembic upgrade head
python -m scripts.seed_demo_users
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The seed command prompts for both account passwords unless `SEED_EMPLOYEE_PASSWORD` and `SEED_HR_PASSWORD` are set in the environment. Swagger UI is at `http://localhost:8000/docs`; health is at `http://localhost:8000/api/v1/health`.

For local Docker PostgreSQL, copy the root `.env.example` to `.env`, copy `backend/.env.example` to `backend/.env`, set a real development `JWT_SECRET_KEY` in `backend/.env`, then run:

```powershell
cd E:\AttendTrack
docker compose up --build
docker compose exec backend alembic upgrade head
```

For Supabase PostgreSQL, set the backend `DATABASE_URL` to a server-side connection string using `postgresql+psycopg://...` and `sslmode=require`. Keep all database credentials on the server.

## Render deployment

The root `render.yaml` Blueprint provisions a FastAPI Docker web service on Render, uses Supabase PostgreSQL via a secret `DATABASE_URL`, applies Alembic migrations before deploy, and generates a JWT secret. See [Render deployment](docs/RENDER_DEPLOYMENT.md) for deployment steps, mobile API URL configuration, and production cautions. Review Render's plan prices before provisioning; this repository does not create cloud resources automatically.

## Mobile quick start

See [Android setup](docs/ANDROID_SETUP.md). Install Android Studio and the SDK components listed there, install Node 22.11+ (the scaffold was generated with Node 24), then:

```powershell
cd E:\AttendTrack\mobile
npm install
npm start
```

The app defaults to the deployed HTTPS API. For local Android emulator development, override `ATTENDTRACK_API_URL` with `http://10.0.2.2:8000/api/v1` in `mobile/android/gradle.properties` or pass it as a Gradle property. Configure a restricted Google Maps Android API key as documented in [Android setup](docs/ANDROID_SETUP.md).

## Tests and builds

```powershell
cd E:\AttendTrack\backend
pytest -v

cd E:\AttendTrack\mobile
npm run typecheck
npm test -- --runInBand
npm run lint
```

Windows debug APK command:

```powershell
cd E:\AttendTrack\mobile\android
.\gradlew.bat assembleDebug
```

Build output, if the Android SDK and compatible toolchain are installed, is `mobile\android\app\build\outputs\apk\debug\app-debug.apk`. Release signing and release build are not configured with a user keystore; see [APK build guide](docs/APK_BUILD_GUIDE.md).

## Configuration and assumptions

- Initial roles are `employee` and `hr`; organization/tenant isolation is not implemented.
- Offline location samples are durable. Offline provisional check-in/check-out operations are not implemented; check-in and check-out require a server response.
- Local SQLite location records are retained on-device (synced records are marked, not purged). Failed server-rejected samples remain flagged locally.
- Location timestamps preserve device capture time; server receipt time is recorded separately.
- Route polylines connect captured GPS samples; they do not prove the actual road travelled.
- Mock-location checks are best-effort and cannot guarantee genuine GPS on rooted or compromised devices.
- Do not use the generated debug signing key in a release.
