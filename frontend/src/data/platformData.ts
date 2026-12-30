/**
 * Factual product metadata derived directly from pricing.json and README.md.
 * Do not fabricate capabilities or rates.
 */

export interface PricingCoverageRow {
  service: string;
  keyPrefix: string;
  status: "verified" | "partial";
  regionScope: string;
  freeAllowanceSummary: string;
  paidRateNote: string;
}

export const PRICING_COVERAGE_TABLE: PricingCoverageRow[] = [
  {
    service: "Cloud Run (request-based)",
    keyPrefix: "cloud_run_requests.*",
    status: "verified",
    regionScope: "us-central1 (Tier 1)",
    freeAllowanceSummary: "2M requests, 180K vCPU-s, 360K GiB-s / mo",
    paidRateNote: "Verified: $0.40/M req, $0.000024/vCPU-s, $0.0000025/GiB-s",
  },
  {
    service: "Cloud Firestore",
    keyPrefix: "firestore.*",
    status: "partial",
    regionScope: "Per project (fixed location)",
    freeAllowanceSummary: "1 GiB; 50K reads, 20K writes, 20K deletes / day",
    paidRateNote: "Paid rates not verified (stored as null)",
  },
  {
    service: "Cloud Storage (Standard)",
    keyPrefix: "cloud_storage.*",
    status: "partial",
    regionScope: "us-east1, us-west1, us-central1",
    freeAllowanceSummary: "5 GB-mo, 5K Class A, 50K Class B ops / mo",
    paidRateNote: "Paid rates not verified (stored as null)",
  },
  {
    service: "Compute Engine e2-micro",
    keyPrefix: "compute_engine_e2_micro.*",
    status: "partial",
    regionScope: "us-west1, us-central1, us-east1",
    freeAllowanceSummary: "~730 instance-hours/mo + 30 GB-mo disk",
    paidRateNote: "Paid rates not verified (stored as null)",
  },
  {
    service: "Secret Manager",
    keyPrefix: "secret_manager.*",
    status: "partial",
    regionScope: "Not region-restricted",
    freeAllowanceSummary: "6 active versions, 10K access ops / mo",
    paidRateNote: "Paid rates not verified (stored as null)",
  },
  {
    service: "Artifact Registry",
    keyPrefix: "artifact_registry.*",
    status: "partial",
    regionScope: "Not region-restricted",
    freeAllowanceSummary: "0.5 GB-month container storage",
    paidRateNote: "Paid rates not verified (stored as null)",
  },
];

export const PRESET_TAGS: Record<string, string[]> = {
  "Campus Carpool FYP": ["FYP", "FastAPI", "Firestore", "Cloud Run"],
  "Lahore Food Rescue": ["Uploads", "Cloud Storage", "Firestore", "Partial Cost"],
  "E-Commerce MVP": ["Storefront", "High Traffic", "Paid Tier", "Payments"],
};

export const WORKFLOW_STEPS = [
  {
    id: "describe",
    step: "01",
    title: "Describe your app",
    subtitle: "Plain English or offline preset",
    detail:
      "Write a short prompt explaining what you're building — users, uploads, auth, or database needs — or click one of the three offline presets with zero API key required.",
    code: 'POST /api/audits\n{ "description": "...", "users": 5000 }',
  },
  {
    id: "gemini",
    step: "02",
    title: "Gemini outputs quantities only",
    subtitle: "Structured Pydantic schema",
    detail:
      "The backend calls google-genai with response_schema=CloudAuditResponse. Gemini suggests Google Cloud services, a Mermaid graph, and baseline usage for 5,000 users. Any prices it tries to write are ignored.",
    code: "CloudAuditResponse {\n  components[], usage[],\n  free_tier_path[], risks[3]\n}",
  },
  {
    id: "pricing",
    step: "03",
    title: "Python prices deterministically",
    subtitle: "pricing.json + live FX rate",
    detail:
      "spec2cloud/pricing.py scales usage linearly from 5,000 users, converts daily vs monthly quotas (30 days), applies free allowances once, and multiplies verified rates. Null prices stay 'unknown' — never zero.",
    code: "open.er-api.com -> PKR/USD\nfallback: 278.00 PKR/USD",
  },
  {
    id: "deliver",
    step: "04",
    title: "Review plan, traps & export",
    subtitle: "Instant repricing & Markdown",
    detail:
      "Drag the monthly users slider (100 to 100,000) to reprice via POST /api/costs without touching Gemini. Inspect the top 3 traps with concrete fixes and download cloud-audit.md.",
    code: "POST /api/costs\n-> cloud-audit.md",
  },
] as const;

export const QUICKSTART_TABS = [
  {
    id: "web",
    label: "Web App (Vite)",
    command: `cd frontend\nnpm ci\nnpm run dev\n# http://127.0.0.1:5173 (proxies /api -> :8000)`,
    note: "Requires Node 24.15+ and the FastAPI backend running on port 8000.",
  },
  {
    id: "api",
    label: "FastAPI Backend",
    command: `python -m pip install -r requirements-backend.txt\npython -m uvicorn backend.main:app --port 8000\n# Interactive OpenAPI docs: http://127.0.0.1:8000/docs`,
    note: "Reads GEMINI_API_KEY from .env on the server. The browser never holds the key.",
  },
  {
    id: "streamlit",
    label: "Streamlit App",
    command: `python -m venv .venv\n.\\.venv\\Scripts\\python -m pip install -r requirements.txt\n.\\.venv\\Scripts\\streamlit run app.py`,
    note: "Original single-file Python UI using the same spec2cloud core package.",
  },
] as const;
