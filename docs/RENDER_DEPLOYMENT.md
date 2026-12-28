# Deploy AttendTrack on Render

The repository includes a Render Blueprint at `render.yaml`. It describes a Docker-based FastAPI web service and a managed PostgreSQL database. The API remains FastAPI; Render hosts it, and Firebase is not required for this setup.

## Deploy

1. Push this repository to a Git provider account that Render can access.
2. In Render, choose **New → Blueprint**, connect the repository, and select the branch containing `render.yaml`.
3. Review the Blueprint's service and database plans and their prices before applying it. A persistent PostgreSQL service and an always-on API may incur charges.
4. Apply the Blueprint. Render generates `JWT_SECRET_KEY`, connects the API to the database using its private connection string, runs `alembic upgrade head` before deploy, and checks `/api/v1/health`.
5. After the first successful deploy, copy the service's HTTPS URL, for example `https://attendtrack-api.onrender.com`.
6. Configure the Android build with that API base URL, including `/api/v1`, for example:

   ```powershell
   cd E:\AttendTrack\mobile\android
   .\gradlew.bat assembleRelease -PATTENDTRACK_API_URL=https://attendtrack-api.onrender.com/api/v1
   ```

   Release signing must be configured with a private release keystore before distributing the APK. Never commit the keystore or its passwords.

## Operations and safety

- Keep `JWT_SECRET_KEY` and database credentials in Render's environment/secret settings; never put them in the mobile app or source control.
- Do not run `scripts.seed_demo_users` in production. Provision real accounts through a reviewed administrative workflow.
- Render's health check verifies database connectivity. Confirm the deploy logs show the Alembic migration completed before testing login.
- Use the HTTPS URL in the Android build. Do not enable cleartext traffic for the production API.
- Back up PostgreSQL and test a restore before relying on production attendance data.
- The generated demo app has no organization/tenant isolation yet; do not host multiple unrelated organizations in this deployment.
- Configure Google Maps separately with a restricted Android key if HR route maps are required.

This file prepares the project for Render but does not create cloud resources. A Render account, repository access, and confirmation of the service/database plans are required to provision the live deployment.
