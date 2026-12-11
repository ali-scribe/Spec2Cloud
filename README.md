# Spec2Cloud

Describe your app and see its cloud architecture, an estimated monthly bill in PKR, a free-tier path and the top three cost and security traps before you deploy. Spec2Cloud is a planning assistant: it does not create, change or bill any cloud resources.

## Problem and users

Pakistani CS students, final-year project teams, hackathon builders and other beginners on small budgets can build apps but often cannot predict what hosting will cost. Free-tier rules are spread across many pages, and limits differ by day, month and region. Spec2Cloud turns a short description into a plan with a cost estimate, and it is honest about what it does not know.

## Features

- **Architecture from a description**: Gemini suggests Google Cloud services, how they connect and a Mermaid diagram. The diagram also appears as plain text.
- **Deterministic cost estimate**: Python prices the usage from `pricing.json`. The result is shown in PKR first and USD second, before and after free allowances.
- **Monthly users slider**: 100 to 100,000 users (default 5,000). It reprices instantly without calling Gemini again.
- **Free-tier path**: shows eligibility, regions and limits, and says that usage beyond the limits is billed.
- **Top 3 traps**: each has a worded severity (HIGH, MEDIUM or LOW) and a concrete fix.
- **`cloud-audit.md` download** of the current result.
- **Three offline presets** that need no API key and no internet.

## How it works

**Gemini (quantities only).** `gemini_service.generate_audit()` calls the Gemini API with the official `google-genai` SDK and structured output (`response_schema=CloudAuditResponse`, a Pydantic model).
- **Usage only:** Gemini returns services and usage amounts for 5,000 monthly users. It is told never to give prices, and any prices it writes are ignored.
- **Model choice:** the primary and fallback models come from `.env`. On a rate limit (429) or an unavailable model, the fallback is tried once. Gemini limits apply per project, so a project-wide limit stops both models.
- **Errors:** they show a plain message and an offline-sample button.
- **Cleaning the output:** the model's diagram is rebuilt from parsed nodes and edges before it is rendered. Unknown pricing keys are dropped and listed.

**Python pricing.** `calculate_costs()` does all the arithmetic:
- It scales usage linearly from the 5,000-user baseline. This is a stated assumption.
- It converts daily and monthly amounts (a month is 30 days) and compares daily free quotas per day.
- It applies each free allowance once, then multiplies the remaining usage by the listed price.
- PKR uses the live rate from open.er-api.com, cached for an hour. If that fails, it uses a labelled fallback of 278 PKR/USD.

**Unknown prices are never zero.** `pricing.json` stores `null` where a rate was not verified. Only the Cloud Run request-based rates are verified today. Lines without a verified price show "unknown (billable usage, price not verified)" and are left out of the total.
- The hero then reads "Known monthly cost (priced services only)" and an amber "Partial estimate" notice names the missing services.
- A known total of Rs. 0 is labelled as the known part only, never as a free deployment.

## Offline presets

**Campus Carpool FYP**, **Lahore Food Rescue** and **E-Commerce MVP** are complete local samples, labelled "Illustrative sample, not Gemini output". One click shows the whole result with no API call. Their usage figures are made-up assumptions, not real user data.

## Themes

`.streamlit/config.toml` defines a Dark palette (the approved design) and a separate, accessible Light palette. The app follows the visitor's system light or dark setting, which was checked in Chrome. Text and button contrast in both palettes meets WCAG AA and is checked by the tests.

## Tech stack

Python 3.11+ (tested on 3.12), Streamlit 1.67, `google-genai`, Pydantic 2 and Requests. ruff and pytest are development tools only. There is no database and no login.

## Project structure

```
app.py               Streamlit UI (layout, states, session state); imports gemini_service
gemini_service.py    compatibility façade: re-exports the spec2cloud API under its original names
spec2cloud/          core logic, no Streamlit dependency
  schemas.py         Pydantic response schema, validators, severity ranking
  pricing.py         loads pricing.json, deterministic cost calculation, price coverage
  mermaid.py         diagram validation, safe fallback diagram, diagram as text
  export.py          USD formatting and the cloud-audit.md report
  presets.py         the three offline presets
  fx.py              live USD to PKR rate with a labelled fallback
  settings.py        model IDs, input limits, .env and environment reading
  gemini.py          prompt, Gemini call, single fallback, error messages
pricing.json         prices and free allowances (null = not verified), sources, recorded check date
frontend/            React + TypeScript web app (Vite) over the API; see "Run the web app"
requirements.txt     runtime dependencies
.streamlit/config.toml   Dark and Light themes
tests/               pytest and Streamlit AppTest checks
  golden/            frozen pricing and cloud-audit.md outputs for every preset at 4 user counts
  reference/         frozen copy of gemini_service.py before the package split, used for equivalence tests
.kiro/               steering rules, specs, hooks and agents used to build the project
```

`app.py` and the tests import only `gemini_service`, which keeps every name it had before the code moved into `spec2cloud/`. `pricing.json` stays in the project root and is the only source of prices.

## Setup

Requires Python 3.11 or newer.

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m pip install ruff pytest   # only for development
copy .env.example .env
```

Put your key in `.env` (from https://aistudio.google.com/apikey):

```
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-4-hydrogen
GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite
```

`.env` is in `.gitignore`. Never commit it or paste the key into code, issues or screenshots. Without a key, the presets still work and Generate shows a clear message.

## Run, test and lint

```powershell
.\.venv\Scripts\streamlit run app.py
.\.venv\Scripts\python -m pytest -q
.\.venv\Scripts\python -m ruff check . ; .\.venv\Scripts\python -m ruff format --check .
```

## Run the API

A FastAPI backend in `backend/` serves the same core over JSON, for the React web app in `frontend/`. It reaches the core only through `gemini_service`, so prices, rates and Gemini calls work exactly as in the Streamlit app. The Streamlit app is unchanged.

```powershell
python -m pip install -r requirements-backend.txt       # API only, no Streamlit
python -m pip install -r requirements-backend-dev.txt   # plus httpx for the API tests
python -m uvicorn backend.main:app --port 8000
```

| Endpoint | What it does |
|---|---|
| `GET /api/health` | `status`, whether a Gemini key is configured (true/false only), pricing check date |
| `GET /api/presets` | the three offline presets and the sample label |
| `POST /api/audits` | full plan from exactly one of `preset` or `description`, plus `users` (100 to 100,000) |
| `POST /api/costs` | reprices `usage` for a new `users` value without calling Gemini |

Interactive docs are at `/docs`. Errors always have the shape `{"error": {"kind", "message", "details"}}`.

- The server reads `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_FALLBACK_MODEL` from the environment or `.env`. Clients cannot send a key, a model, a price, a rate or a total; unknown fields are rejected.
- Optional settings: `S2C_MAX_BODY_BYTES` (16384), `S2C_RATE_LIMIT_REQUESTS` (60 per minute), `S2C_RATE_LIMIT_AUDITS` (5 Gemini plans per minute), `S2C_RATE_LIMIT_WINDOW_S` (60), `S2C_TRUST_PROXY` (off) and `S2C_CORS_ORIGINS` (empty, so no CORS; exact origins only, never `*`).
- **Rate limits are in memory.** They apply per process and reset on restart, so run one Uvicorn worker. Behind a proxy, every user shares the proxy's address unless `S2C_TRUST_PROXY` is on, and only enable that behind a proxy that overwrites `X-Forwarded-For`.

## Run the web app

`frontend/` is a React web app for the same API. It only displays what the API returns: Python still does all pricing, and the browser never holds the Gemini key. The Streamlit app is unchanged and is still the only one with the `cloud-audit.md` download.

Requires Node 24.15 or newer. Start the API on port 8000 first (see above), then:

```powershell
cd frontend
npm ci
npm run dev    # http://127.0.0.1:5173; /api is forwarded to 127.0.0.1:8000
```

Checks, run one at a time:

```powershell
npm run check                    # typecheck, lint, unit tests, production build
npx playwright install chromium  # once, before the first end-to-end run
npm run test:e2e                 # browser tests against recorded API responses; starts its own server on 5174
```

`npx playwright test -c playwright.live.config.ts --workers=1`, run after `npm run build`, starts the real API and `vite preview` (ports 8000 and 4173 must be free). It checks the presets and repricing end to end, with Gemini switched off.

To serve the build from another origin, set `VITE_API_BASE_URL` when building, and `S2C_CORS_ORIGINS` to the exact web origin on the API. A Content-Security-Policy of `default-src 'self'` works for the tested paths, except that the Mermaid fallback diagram also needs `style-src 'self' 'unsafe-inline'`. No `unsafe-eval` is needed.

## Limitations and pricing assumptions

- **Estimates only, not a quote.** They are indicative, not a guaranteed cloud bill. Free tier is not guaranteed zero-cost hosting, and Google can change it.
- **Partial pricing:** paid rates are verified only for Cloud Run (request-based billing, Tier 1 / us-central1). Firestore, Cloud Storage, Compute Engine, Secret Manager and Artifact Registry have free allowances recorded but paid rates marked unknown. Egress and hosting (for example Firebase Hosting) are not priced.
- **Simplified usage:** usage is an assumption, and linear scaling ignores caching, traffic peaks and real resource behaviour.
- **Free allowances:** they are applied per usage line, not combined across a billing account.
- **Gemini availability:** suggestions can be wrong. `gemini-4-hydrogen` sometimes returned "high demand" (503) in testing, and the fallback handled it.

## Demo walkthrough (about 45 seconds)

1. Open the app and click **Lahore Food Rescue**. The full result appears offline with the "Illustrative sample" tag.
2. Point at the PKR hero and the "Partial estimate" notice: Firestore has no verified price, so the known cost is the only total shown.
3. Move **Monthly users** to 20,000. The bill reprices instantly and the delta shows the increase against 5,000 users.
4. Scroll through the cost table ("price not verified"), the architecture diagram, the free path with region limits, and the three traps with fixes.
5. Click **Download cloud-audit.md**.
6. Optional, with a key: type your own app idea and click **Generate plan**. The tag shows exactly which Gemini model answered.
