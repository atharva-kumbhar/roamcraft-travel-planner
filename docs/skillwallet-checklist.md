# Detailed SkillWallet workflow check

Reviewed 14 December 2026 against the expanded activity descriptions pasted by the user. The user explicitly asked to make only necessary changes and not install editors.

## Necessary requirements

| Milestone | Result |
| --- | --- |
| 1. Environment / AI-assisted project setup | Node, React, Python and GitHub repository exist. AI-assisted code, organized frontend/backend folders and documentation are already present. Cursor installation is not required for the running app, and the user asked not to install editors. |
| 2. Supabase | Project URL and publishable keys are configured in ignored environment files. `supabase/schema.sql` is the travel schema. Creating the actual tables and validating database updates still requires SQL-editor or management-tool access. |
| 3. Preferences, prompts and recommendations | Three-step React builder, validated Pydantic schemas, group size/budget, interests, pace, vibe, dietary needs and mobility needs. `/api/recommendations` returns categorized AI ideas before generation. Users can select favorites; they reach the itinerary prompt as `must_sees`. FastAPI routes use `APIRouter`. |
| 4. Generation and personalization | Async `LLMProvider` contract and Groq implementation, with the optional existing Gemini implementation retained. The itinerary has chronological day/time entries, accommodation and transport suggestions. Day regeneration preserves other days and accepts refinement instructions. Neighborhood grouping and time buffers are requested in prompts; verified route/traffic optimization is not implemented or claimed. |
| 5. Save, share, export and configuration | Trip CRUD APIs, cloud library, owner/member permissions, revision conflict checks, snapshot sharing and JSON export are implemented. Actual cloud save/update/share tests remain blocked until the Supabase schema is applied. Provider keys remain server-side. |
| 6. Hosting | Latest activity explicitly says **frontend on Render, backend on Vercel**. `render.yaml` now defines the static React frontend; `backend/vercel.json` and `backend/pyproject.toml` configure FastAPI. The old root Vercel frontend config remains available as an alternative and is not the backend project root. Actual deployment still requires connected hosting accounts. |
| 7. Final testing and documentation | Production build, frontend unit tests, backend tests and Chrome workflows pass. Tests cover recommendation selection and propagation of vibe/diet/mobility preferences. Live database changes and deployed cross-account behavior cannot be certified before database setup and hosting access. |

## Copied or optional instructions not applied

- `ai-symptom-checker`, `submissions`, `symptom_rules`, and `server/src/config/schema.sql` belong to another project's template. The “6 tables” instruction lists only three names and is inconsistent. Roamcraft uses `trips`, `trip_members`, and Supabase's managed authentication users.
- Groq is the selected AI provider. Hugging Face and Ollama are alternatives, not additional keys/services needed simultaneously.
- Supabase issues the user JWT and the backend validates it with Supabase. The application does not need its own signing `SECRET_KEY`, registration database, or service-role key for user operations.
- Both environment files are valid for this frontend/backend layout; the original example's `C:\INTERNSHIP\...` path is not a required deployment path.
- Cursor is an optional authoring environment. ChatGPT/Codex assistance has already been used. No editor downloads or installations were performed.
- Lucide supplies icons; existing CSS transitions and reduced-motion support provide interface motion. Adding Framer Motion solely to match explanatory text is unnecessary.
- No unused Hugging Face/Ollama integrations, unrelated tables, or redundant auth system were added.

## What is still external

1. Apply the prepared SQL through Supabase SQL Editor or a connected management tool.
2. Validate real save/load/edit/delete and two-account sharing against that database.
3. Connect Vercel and Render, supply deployment environment variables, then verify the deployed app.
4. Confirm with the evaluator if actual map routing, PDF export, or exact named libraries are mandatory; the supplied detailed text does not specify a routing data provider or export format. Current export is JSON, and routes/costs are suggestions.

The full deployment steps are in [deployment.md](deployment.md). The older [requirements-review.md](requirements-review.md) is a historical review; this detailed checklist supersedes its hosting arrangement and newly completed builder/recommendation gaps.
