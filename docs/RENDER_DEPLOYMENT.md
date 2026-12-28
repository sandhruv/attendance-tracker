# Deploy AttendTrack on Render

The repository includes a Render Blueprint at `render.yaml`. It describes a Docker-based FastAPI web service hosted on Render and uses Supabase for PostgreSQL. Firebase is not required for this setup.

## Deploy

1. Push this repository to a Git provider account that Render can access.
2. In Render, choose **New → Blueprint**, connect the repository, and select the branch containing `render.yaml`.
3. Before applying the Blueprint, have a Supabase project ready. In Supabase, copy the **Session pooler** connection string and ensure the password is URL-encoded. In the Render Blueprint prompt, set `DATABASE_URL` to that server-side URL, including `sslmode=require`. Do not use a client-side/anon key.
4. Review the Render web-service plan and price before applying it. Render generates `JWT_SECRET_KEY`; Supabase remains the database provider.
5. Apply the Blueprint. Render runs `alembic upgrade head` before deploy and checks `/api/v1/health`.
6. After the first successful deploy, copy the service's HTTPS URL, currently `https://attendance-tracker-afxg.onrender.com`.
7. Configure the Android build with that API base URL, including `/api/v1`, for example:

   ```powershell
   cd E:\AttendTrack\mobile\android
   .\gradlew.bat assembleRelease -PATTENDTRACK_API_URL=https://attendance-tracker-afxg.onrender.com/api/v1
   ```

   Release signing must be configured with a private release keystore before distributing the APK. Never commit the keystore or its passwords.

## Operations and safety

- Keep `JWT_SECRET_KEY` and the Supabase `DATABASE_URL` in Render's environment/secret settings; never put them in the mobile app or source control.
- Do not run `scripts.seed_demo_users` in production. Provision real accounts through a reviewed administrative workflow.
- Render's health check verifies database connectivity. Confirm the deploy logs show the Alembic migration completed before testing login.
- Use the HTTPS URL in the Android build. Do not enable cleartext traffic for the production API.
- Configure Supabase backups and test a restore before relying on production attendance data.
- The generated demo app has no organization/tenant isolation yet; do not host multiple unrelated organizations in this deployment.
- Configure Google Maps separately with a restricted Android key if HR route maps are required.

This file prepares the API for Render + Supabase but does not create cloud resources. A Render account, repository access, a Supabase project, and confirmation of the Render service plan are required to provision the live deployment.
