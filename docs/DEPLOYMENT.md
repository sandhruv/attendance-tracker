# Deployment

## Local development

Docker Compose starts a private local PostgreSQL container and FastAPI API. Create `backend/.env` from `backend/.env.example`, replace the JWT key, then run `docker compose up --build` and `docker compose exec backend alembic upgrade head`. The DB has no host-published port by default.

To use Supabase from Docker, set `DATABASE_URL` in the backend secret environment to the Supabase `postgresql+psycopg://...` URL with SSL instead of the local compose default. Apply migrations with the deployment's migration connection.

## Production checklist

- Deploy FastAPI behind a TLS reverse proxy or managed HTTPS endpoint; never use cleartext mobile traffic.
- Store JWT and database secrets in a managed secret store, rotate them, and redact them from logs.
- Use a Supabase runtime pooler sized to application concurrency; run migrations through a direct DB connection where necessary.
- Apply reviewed Alembic migrations before serving new app/backend code.
- Set resource limits, health checks, firewall rules, structured log handling, alerts, and backup/PITR policy.
- Configure backups and periodically perform a restore test.
- Create users through an admin provisioning workflow; never ship demo credentials.
- Review data-retention/privacy obligations and Google Play background-location disclosure requirements.

No reverse proxy, production domain, production TLS certificate, production Supabase instance, secrets store, or release signing key is supplied in this workspace.
