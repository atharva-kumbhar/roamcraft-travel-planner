# Deploy the full application

The detailed SkillWallet workflow specifies **React frontend on Render** and **FastAPI backend on Vercel**. These instructions supersede the earlier architecture picture, which used the reverse hosting arrangement. The existing GitHub Pages app and recording remain available as portfolio links.

## Verified deployment status — 14 December 2026

- Backend: https://roamcraft-api.vercel.app
- API health: `/api/health` responds HTTP 200 with AI configured and authentication required.
- Anonymous generation: rejected with HTTP 401 as intended.
- Production Groq and Supabase settings are configured on Vercel; key values are not included in this repository.
- The Vercel GitHub project uses `backend` as its root. Native FastAPI builds are used; the obsolete frontend Vercel build configuration has been removed.
- Render frontend: https://roamcraft-web.onrender.com — static-site deployment is live.
- Frontend build-time environment includes the production Vercel API URL and Supabase public settings. API CORS preflight permits the exact Render origin.
- Browser checks cover the public dashboard, three-step builder, sign-in screen and mobile layout. Real sign-in and private cloud writes require separate account/database testing.
- Database tables: `trips` and `trip_members` still return HTTP 404 / PGRST205. Apply `supabase/schema.sql` before expecting cloud saving or shared editing to work.

## 1. Supabase database

Run `supabase/schema.sql` in the project's SQL Editor, or apply it with a connected Supabase management tool. It creates `trips`, `trip_members`, policies and sharing functions. The supplied activity's `submissions` and `symptom_rules` tables and `ai-symptom-checker` name are copied from a different project and are not used by Roamcraft. The statement "6 tables" followed by three unrelated names is not a valid travel schema.

Use the project's URL and publishable key. No service-role key is required for normal user operations; requests carry the signed-in user's Supabase JWT. The backend verifies this token against Supabase. A separate application `SECRET_KEY` is unnecessary because Roamcraft does not issue its own JWTs.

## 2. FastAPI backend on Vercel

1. Import the GitHub repository as a **new Vercel project**, with **Root Directory set to `backend`**. Set the project Root Directory to `backend`. CLI deployments can upload from the repository root once that project setting is saved.
2. Use the FastAPI framework detection. `backend/pyproject.toml` explicitly identifies `app.main:app`, and `backend/vercel.json` selects native FastAPI deployment and disables the inherited frontend build command. Do not run a persistent Uvicorn process as the production start command on Vercel.
3. Set these project environment variables:

```env
AI_PROVIDER=groq
GROQ_API_KEY=<your private Groq key>
GROQ_MODEL=openai/gpt-oss-120b
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=<publishable key>
REQUIRE_AUTH=true
ALLOWED_ORIGINS=https://<your-frontend>.onrender.com
RATE_LIMIT_PER_HOUR=20
```

4. Deploy and verify `https://<your-api>.vercel.app/api/health` and `/docs`.
5. The hourly limiter is in memory per process. Vercel can scale across instances or recycle them, so it is a best-effort local limit, not a guaranteed global quota. Set provider-side usage limits; use shared storage for an enforceable global limit when needed.

## 3. React frontend on Render

1. Create a **Static Site** from the GitHub repository, or use the supplied `render.yaml` Blueprint.
2. Repository root is the build root; build with `npm ci && npm run build`; publish `dist`.
3. Set the public, build-time configuration:

```env
VITE_API_URL=https://<your-api>.vercel.app
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key>
```

4. The Blueprint includes SPA fallback routing. Existing static files, including the demo video, should be served directly. Check `/demo/index.html` and its MP4 after deploy.
5. Redeploy the static frontend whenever these environment variables change. Never set `VITE_GROQ_API_KEY` or put an AI key in any frontend variable.

## 4. Authentication and final checks

- Set Supabase Auth's Site URL to your exact Render frontend URL, and allow it in redirect URLs. Add localhost URLs only for local development.
- Set the Vercel backend's `ALLOWED_ORIGINS` to the exact Render origin and redeploy after changing it.
- Sign up/sign in with real accounts; test a solo, couple and group itinerary.
- Confirm the chosen vibe, dietary requirements, mobility requirements and selected recommended experiences reach the itinerary.
- Save, reload, edit, delete and regenerate a trip; confirm database rows change.
- Invite a second existing account, refresh the cloud library, verify shared editing, test conflicting saves and revoke access. Confirm unrelated accounts cannot read the trip.
- Test the JSON export and snapshot link. Routes and costs remain AI estimates; the app does not promise live routing, availability or traffic information.

## Optional services and tools

Groq is the selected provider. Hugging Face and Ollama are alternatives, not cumulative requirements. Cursor is an authoring-tool suggestion; installing another editor is unnecessary for deployment or app behavior. Lucide and CSS transitions already supply icons and motion; Framer Motion is not needed to make the application work.

Official hosting references: [FastAPI on Vercel](https://vercel.com/docs/frameworks/backend/fastapi), [Render Blueprint reference](https://render.com/docs/blueprint-spec).

Actual deployment still requires connected hosting accounts or credentials and database-management access. Configuration files alone are not proof of deployment or database validation.
