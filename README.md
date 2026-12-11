# IPS Activa

## Backend

The FastAPI backend uses `SUPABASE_URL` and `SUPABASE_KEY` to connect to Supabase. Configure these, along with the following administrator credentials, as environment variables in Render:

- `ADMIN_USERNAME`: administrator login name.
- `ADMIN_PASSWORD`: a unique, strong administrator password.
- `ADMIN_TOKEN_SECRET`: a randomly generated secret with at least 32 characters.

Do not commit these values or put them in the frontend. The admin login issues a bearer token that expires after 30 minutes. `GET /api/contactos` requires that token; `POST /api/contactos` remains available to the public contact form.

## Frontend deployment

The static website is in `frontend/`. Configure the Vercel project to use `frontend` as its Root Directory. The administrator page is available at `/admin`.

The frontend reads contacts from the FastAPI service at `https://dichackaton2026back.onrender.com`.
