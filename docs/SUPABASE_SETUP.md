# Supabase PostgreSQL setup

1. Create a Supabase project and choose the production region/data-retention policy with the organization.
2. In project database settings, obtain a server-side PostgreSQL connection string. Use the direct connection for migrations and a pooler connection for API runtime if the deployment topology requires it.
3. Keep the connection string only in backend environment/secret storage. Never put it in `mobile/`, an APK, or client-side Supabase SDK configuration.
4. Configure `DATABASE_URL` using the `postgresql+psycopg://` driver form and TLS, for example `postgresql+psycopg://USER:PASSWORD@HOST:5432/postgres?sslmode=require`. URL-encode special characters in the password.
5. Configure a random `JWT_SECRET_KEY` (at least 32 random bytes), `APP_ENV=production`, `DEBUG=false`, and the business time zone in the API deployment.
6. Deploy the Alembic migration with the migration connection: `alembic upgrade head`.
7. Verify `GET /api/v1/health`, inspect database tables/indexes in Supabase, and create HR/employee accounts through a controlled provisioning process (the demo seed command is not for production).

Use the Supabase dashboard for database administration and monitoring. Enable backups/PITR as required by the organization's retention and recovery objectives, review connection pooling limits, rotate DB credentials, restrict network access where supported, and test restore procedures. Supabase Auth is not used; the app's FastAPI JWT architecture is authoritative.
