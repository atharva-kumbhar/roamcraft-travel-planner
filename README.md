# Roamcraft

**A little planning. A lot of possibility.**

A personalized travel itinerary planner with a React + TypeScript frontend, FastAPI backend, Supabase authentication and shared trip storage, and Gemini / Groq generation. Designed as a quiet travel journal: warm paper, forest green, expressive serif headings, and destination photography.

![Roamcraft dashboard](docs/dashboard.png)

## What you can do

- Build a 1–14 day trip from destination, dates, total group budget, currency, interests, travel style, group size and pace.
- Explore a curated Kyoto sample immediately, without credentials. Other sample destinations use a clearly labeled generic framework.
- Generate structured AI itineraries with neighborhood-based scheduling, dining, accommodation and transport suggestions.
- Edit activities and costs, remove stops, regenerate a specific day with instructions, and rebuild with different preferences.
- Keep browser-local trips, export JSON and share portable snapshot links.
- Sign up, sign in and reset passwords through Supabase. Save, load and delete cloud trips under row-level security.
- Invite existing accounts to edit a shared cloud trip, refresh the latest copy, and detect conflicting saves using optimistic version checks.
- Review group cost estimates with shared-room calculations and an over-budget notice.
- Use responsive desktop and mobile layouts with keyboard-accessible native dialogs.

## Run the design first

Requirements: Node.js 22.20+ and Python 3.10+ (3.12 recommended).

```sh
npm ci
npm run dev
```

Open http://localhost:5173. No credentials or backend are needed for the sample experience. Select **Plan a journey → Explore sample**. Browser saves stay on that browser and origin; clearing site data removes them.

## Connect the backend

```sh
python -m venv backend/.venv
# Windows PowerShell:
backend/.venv/Scripts/Activate.ps1
# macOS/Linux: source backend/.venv/bin/activate
pip install -r backend/requirements.txt
```

Copy `backend/.env.example` to `backend/.env`, then configure either:

| Provider | Settings |
| --- | --- |
| Google Gemini (default) | `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, optionally `GEMINI_MODEL` |
| Groq (matches the supplied architecture) | `AI_PROVIDER=groq`, `GROQ_API_KEY`, optionally `GROQ_MODEL` |

```sh
cd backend
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs. Health: http://localhost:8000/api/health.

For a private local test without Supabase, set `REQUIRE_AUTH=false` in `backend/.env`. Leave it `true` on any public server. Default generation is authenticated and rate limited. Provider failures are shown as errors; AI mode never falls back to fabricated sample results.

## Supabase setup

1. Create a Supabase project and run [supabase/schema.sql](supabase/schema.sql) in its SQL editor.
2. Enable email/password authentication. Configure the site URL and allowed redirect URLs to include your frontend (localhost during development, then your deployed URL). Password recovery returns to this URL.
3. Copy `.env.example` to `.env` at the project root. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and **anon public key**. Set `VITE_API_URL=http://localhost:8000`.
4. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` on the backend too. Restart both servers after changing environment files.
5. Create two accounts to try group planning: the owner saves a trip, opens **Share**, and adds the other account’s email. That traveler opens **Saved trips → Sync cloud**. Both can edit and save; only the owner can invite, revoke access, or delete the shared trip.

Never use a Supabase service-role key in the frontend. Database ownership and membership policies apply even if a client bypasses the UI. Members cannot change trip ownership. Invitations grant access immediately to existing accounts; this app does not send invitation emails.

Before saving a trip previously loaded from browser storage, sync the cloud library and open its latest cloud copy. Conflicting saves require a refresh rather than silently overwriting changes. Snapshot links are separate copies, not shared cloud documents, and include all trip notes. Export your work before refreshing if you have unsaved changes.

## Architecture

```mermaid
flowchart LR
    User[Traveler] --> React[React / Vite · Vercel or GitHub Pages]
    React --> API[FastAPI · Render]
    React --> Supabase[Supabase Auth + Postgres / RLS]
    API --> Auth[Supabase JWT validation]
    API --> Gemini[Gemini or Groq]
    API --> Unsplash[Optional Unsplash photo search]
```

Trip generation and day regeneration happen on the backend; provider keys never enter the browser. The frontend uses Supabase’s authenticated API for cloud persistence, with SQL authorization and revision checks. The FastAPI API also exposes authenticated trip CRUD for other clients. AI results are validated against Pydantic models and checked for day count and chronological activity times.

Costs are estimates, not booking quotes. Activity costs are per person; accommodation is per room per night, assuming two travelers per room. Flights, visas and unlisted transfers are excluded. Neighborhood grouping reduces suggested backtracking but is not a live routing algorithm. There is no live traffic, booking inventory, weather, verified opening-hours feed or automatic currency conversion.

## Deploy

### Frontend: Vercel

Import this repository. Vite is detected automatically (`npm run build`, output `dist`). Set `VITE_API_URL` to the Render API URL and the two public Supabase variables. Redeploy after changing build-time variables. `vercel.json` includes SPA routing and basic security headers.

### Backend: Render

Use **New → Blueprint**, select this repository, and use `render.yaml`. Set `GEMINI_API_KEY` (or switch to Groq and provide its key), `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `ALLOWED_ORIGINS` to your exact frontend origin, without a trailing slash. Keep `REQUIRE_AUTH=true`. Check `/api/health` after deploy. Free hosting tiers may sleep and need a cold start.

### Portfolio demo: GitHub Pages

The included `pages.yml` workflow builds and publishes the frontend. Set the repository’s **Settings → Pages → Source** to **GitHub Actions**. By default the published design works in sample mode. To enable its cloud features, set repository Actions variables `VITE_API_URL`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then rerun the deployment. These are public client configuration; never place an AI key in a `VITE_` variable.

## Checks

```sh
npm run build
npm test
# Chrome locally; CI installs Playwright Chromium automatically:
npm run test:e2e
cd backend
python -m pytest -q
```

Tests cover budget math, sample boundaries, date validation, authentication requirements, missing provider configuration, rate limiting, generated response contracts, payload limits, and a browser journey from building through editing and persistence. CI runs frontend and backend checks. Live provider calls, Supabase policies, cross-account sharing and deployed backend behavior require configured accounts and should be smoke-tested after credentials are supplied; mocked API tests do not establish live integration success.

The in-memory hourly limit is per backend process; use a shared limiter such as Redis if scaling to multiple processes or instances. Group editing uses refresh-and-save with conflict detection, not live cursors or automatic merging. Photo search is an optional API endpoint; the current interface uses fixed Unsplash image URLs.

## Design research & credits

The visual direction draws on the editorial photography and destination storytelling discussed in [Novilance’s Meridian case study](https://www.novilance.com/portfolio/meridian-travel) and the restrained planning presentation of [Veya Stays](https://www.framer.com/marketplace/templates/veya-stays/). These are references, not copied layouts or purchased templates. Design decisions are documented in [docs/design.md](docs/design.md).

Photography is served from Unsplash: [Kyoto](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e), [Porto](https://images.unsplash.com/photo-1555881400-74d7acaacd8b), [Bali](https://images.unsplash.com/photo-1537996194471-e657df975ab4), [Jaipur](https://images.unsplash.com/photo-1599661046827-dacff0c0f09a). Fonts: Libre Caslon Display and DM Sans via Google Fonts. Icons: Lucide. Application code: MIT license; third-party assets retain their own terms.
