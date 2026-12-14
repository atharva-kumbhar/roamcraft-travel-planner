# Requirements review

**Historical review:** the expanded 14 December workflow is tracked in [skillwallet-checklist.md](skillwallet-checklist.md). It supersedes this review's old hosting arrangement and records the added multi-step builder, explicit personalization fields, recommendation step, and provider abstraction.

Reviewed against the project instructions and three scenarios supplied in this conversation on 13 December 2026 (Asia/Calcutta).

## Overall result

The project substantially matches the requested application in code, but is **not yet a fully deployed, end-to-end verified submission**. A passing build and automated tests do not establish that cloud persistence, shared editing or the public AI workflow are working.

## Instruction checklist

| Instruction | Status | Evidence and remaining work |
| --- | --- | --- |
| Set up the development environment | Partial | Node, Python and frontend dependencies are available; frontend and backend tests run. The earlier D: Python virtual environment is gone and `backend/.venv` is absent. Recreate an isolated backend environment for reproducible local development. |
| Design the architecture | Implemented, hosting incomplete | React/Vite, FastAPI, Supabase and Groq are present. The browser accesses Supabase under its user token for persistence; FastAPI also exposes trip CRUD. Hosting currently differs from the supplied diagram: frontend on GitHub Pages, backend local, rather than frontend on Vercel and backend on Render. Configurations for Vercel and Render are provided. |
| Capture user inputs | Implemented | Destination, dates, total group budget, currency, interests, travel style, group size, pace and free-text needs. Validation restricts trips to 1–14 days. |
| AI itinerary generator | Implemented; live provider tested | Groq generates structured activities, dining suggestions, accommodation and transport text. One live request was previously validated successfully. No canned itinerary generator remains. Tests validate response contracts; every destination or budget combination has not been checked live. |
| FastAPI REST APIs | Implemented and locally tested | Generation, day regeneration, health, optional photo lookup and authenticated trip CRUD. JWT verification, rate limiting, payload limits and Pydantic validation are included. Public hosting remains pending. |
| Supabase authentication and storage | Configured, blocked by missing schema | Project URL and publishable keys are configured locally. Supabase authentication settings endpoint responds with HTTP 200. Both `trips` and `trip_members` return HTTP 404 / PGRST205. SQL and row-level policies are prepared, not applied. Real sign-up/sign-in, private storage and owner/member authorization need end-to-end verification after schema creation. |
| React dashboard and itinerary view | Implemented | Dashboard, builder, discover view, library, day tabs, activity editor, budget estimates, snapshot sharing and responsive navigation. Browser tests use test-only mocked network responses. |
| Edit, regenerate and refine | Implemented with limits | Users edit activity details/costs, remove stops, regenerate one day with instructions, and rebuild from preferences. Rebuilding produces a new trip. There is no dedicated accommodation editor or hotel-tier selector; lodging preferences can be expressed in notes and through regeneration/rebuilding. |
| Optimize scheduling and recommendations | Basic AI implementation | Prompts group stops by neighborhood and request transit buffers; the backend validates chronological unique start times. There is no route-distance engine, verified travel-time optimization, live traffic, live venue availability or guaranteed budget feasibility. Over-budget totals are flagged instead of automatically repaired. |
| Deploy and test | Partial | Frontend is publicly hosted and latest GitHub checks pass. Render/Vercel configuration files exist. Hosted frontend service variables were not detected as configured in the deployed bundle, and no public backend is connected. Live cloud-account and shared-trip tests remain blocked. |

## Scenario fit

1. **Solo weekend:** Inputs, budget, food/culture interests, day-wise generation and editing fit the scenario. Accurate nearby routing and affordable prices remain suggestions, not externally verified facts. Saving requires the missing tables.
2. **Couple vacation:** Couple style, relaxed pace, romance/nature interests, notes for premium accommodation, cost estimates and day regeneration are available. Premium stays have no dedicated structured selector. Sharing code is present but cannot be verified until database setup.
3. **Small group:** Group size, a shared budget, combined interests and notes are captured. Owner invitations, member editing and conflicting-save detection are implemented in code/SQL. This uses manual refresh and save rather than live merging. The missing tables currently prevent the shared cloud workflow.

## Supplied architecture image

- React + Vite: matches.
- FastAPI: matches.
- Supabase database/auth: code and local configuration match; database schema remains uncreated.
- Groq AI: matches; credentials configured and one real generation validated.
- Unsplash API: optional backend endpoint exists; no access key is configured and the UI uses fixed Unsplash photo URLs. Wire the API into the frontend if the evaluator requires that exact integration.
- Vercel frontend + Render backend: deployment manifests exist; those hosting targets are not deployed or verified.

## Priority before submission

1. Apply `supabase/schema.sql` through the SQL editor or a connected Supabase management tool. A publishable API key cannot execute database DDL.
2. Create/sign in to real test accounts and verify private save/load/update/delete, owner/member access, invitation/revocation and conflicting saves. Do not treat mocked browser checks as proof of Supabase authorization.
3. Deploy FastAPI, set the hosted frontend's API URL and Supabase public settings, set backend allowed origins, and configure Supabase site/redirect URLs. Use Vercel/Render if the supplied hosting diagram is mandatory.
4. Test a real solo, couple and group journey on the deployed application.
5. Clarify whether prompt-based geographic grouping satisfies the evaluator's optimization requirement. Add routing/location data only if verified routing is required; do not claim it already exists.
6. Connect optional Unsplash photo search if exact diagram compliance is required.

## Current verification

- Supabase authentication settings: HTTP 200.
- `trips` and `trip_members`: both HTTP 404 / PGRST205 (tables absent).
- Public frontend: HTTP 200.
- Latest GitHub checks and frontend publication: successful.
- Hosted frontend: no populated API/Supabase configuration detected by inspecting its deployed main bundle.
- Local automated checks: production build passed; 4 frontend unit tests, 10 backend tests and 3 Chrome workflow tests passed (17 tests total). Browser API responses are mocked for workflow checks; cloud persistence and permissions are not thereby proven.

No private key values are included in this review.
