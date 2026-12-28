# Supabase PostgreSQL setup

1. Create a Supabase project and choose the production region/data-retention policy with the organization.
2. In project database settings, obtain the **Session pooler** connection string for the Render API and its Alembic migrations. This avoids direct-connection IPv6 reachability issues and uses session pooling for SQLAlchemy.
3. Keep the connection string only in backend environment/secret storage. Never put it in `mobile/`, an APK, or client-side Supabase SDK configuration.
4. In Render's `DATABASE_URL` Blueprint prompt, use the Supabase Session pooler URL with TLS, for example `postgresql+psycopg://USER:PASSWORD@POOLER_HOST:5432/postgres?sslmode=require`. URL-encode special characters in the password. Standard `postgres://` and `postgresql://` URLs are normalized to the `psycopg` driver by the API settings.
5. Configure a random `JWT_SECRET_KEY` (at least 32 random bytes), `APP_ENV=production`, `DEBUG=false`, and the business time zone in the API deployment.
6. Render runs `alembic upgrade head` before each deploy using `DATABASE_URL`. Verify the migration logs and then check `GET /api/v1/health`.
7. Inspect database tables/indexes in Supabase, and create HR/employee accounts through a controlled provisioning process (the demo seed command is not for production).

Use the Supabase dashboard for database administration and monitoring. Enable backups/PITR as required by the organization's retention and recovery objectives, review connection pooling limits, rotate DB credentials, restrict network access where supported, and test restore procedures. Supabase Auth is not used; the app's FastAPI JWT architecture is authoritative.
