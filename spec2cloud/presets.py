"""Spec2Cloud offline presets: three complete local sample audits.

Moved verbatim from gemini_service.py in Phase 1. The samples need no API key,
network or Gemini call and are labelled "Illustrative sample, not Gemini output".
Their usage figures are made-up assumptions, not real user data.
"""

from spec2cloud.schemas import BASELINE_USERS, CloudAuditResponse

# --------------------------------------------------------------- presets ----
SAMPLE_LABEL = "Illustrative sample, not Gemini output"
PRESET_ASSUMPTION = (
    "Sample usage figures are made-up assumptions for "
    f"{BASELINE_USERS:,} monthly users, not real user data."
)


def _u(name: str, key: str, qty: float, period: str, unit: str, why: str) -> dict:
    return {
        "service_name": name,
        "pricing_key": key,
        "baseline_quantity": qty,
        "period": period,
        "usage_unit": unit,
        "assumption": why,
    }


def _risk(severity: str, title: str, explanation: str, mitigation: str) -> dict:
    return {
        "severity": severity,
        "title": title,
        "explanation": explanation,
        "mitigation": mitigation,
    }


_STEP_CLOUD_RUN = {
    "service_name": "Cloud Run",
    "alternative": "Run the FastAPI backend on Cloud Run with request-based billing and 0 minimum instances.",
    "eligibility_notes": "Free requests, vCPU-seconds and GiB-seconds apply per billing account each month; usage above them is billed.",
    "region_notes": "The free tier is applied as a spend discount at Tier 1 prices, so a Tier 1 region such as us-central1 matches the estimate. A US region adds latency for users in Pakistan.",
    "limits_and_overage": "2M requests, 180,000 vCPU-seconds and 360,000 GiB-seconds per month. Beyond that, usage is charged at the listed rates.",
}
_STEP_FIRESTORE = {
    "service_name": "Firestore",
    "alternative": "Use Firestore for app data and keep queries paginated.",
    "eligibility_notes": "The free quota applies per project.",
    "region_notes": "Check the database location when you create it; it cannot be changed later.",
    "limits_and_overage": "1 GiB storage, plus per day: 50,000 reads, 20,000 writes and 20,000 deletes. Paid rates are not verified in this app.",
}
_STEP_STORAGE = {
    "service_name": "Cloud Storage",
    "alternative": "Store uploads in a regional bucket in a free-tier US region.",
    "eligibility_notes": "The free tier covers regional storage in the listed US regions only.",
    "region_notes": "Only us-east1, us-west1 and us-central1 qualify, combined across the three. A bucket elsewhere gets no free allowance.",
    "limits_and_overage": "5 GB-months, 5,000 Class A and 50,000 Class B operations per month. Paid rates are not verified in this app.",
}
_STEP_SECRETS = {
    "service_name": "Secret Manager and Artifact Registry",
    "alternative": "Keep keys in Secret Manager and delete old container images.",
    "eligibility_notes": "Both have small monthly free allowances per billing account.",
    "region_notes": "Allowances are not region-restricted in the documentation checked; confirm before relying on them.",
    "limits_and_overage": "6 active secret versions and 10,000 access operations; 0.5 GB of Artifact Registry storage. Paid rates are not verified in this app.",
}

_PRESET_DATA: dict[str, dict] = {
    "Campus Carpool FYP": {
        "description": (
            "A ride-sharing web app for university students in Lahore. Drivers post "
            "trips, students request seats, and the app matches them and sends "
            "notifications. React frontend, FastAPI backend, Firestore database."
        ),
        "audit": {
            "project_name": "Campus Carpool FYP",
            "project_summary": "A student carpool app: a React site talks to a FastAPI backend on Cloud Run, with trips and users stored in Firestore.",
            "mermaid_diagram": (
                "graph TD\n"
                "U[Student browser] --> W[React web app]\n"
                "W -->|HTTPS| A[FastAPI on Cloud Run]\n"
                "A --> F[Firestore trips and users]\n"
                "A --> S[Secret Manager]\n"
                "R[Artifact Registry] --> A"
            ),
            "components": [
                {
                    "name": "React web app",
                    "purpose": "The pages students use to post and find trips.",
                    "cloud_service": "Firebase Hosting (not priced here)",
                    "category": "networking",
                },
                {
                    "name": "FastAPI backend",
                    "purpose": "Matches riders with drivers and enforces rules.",
                    "cloud_service": "Cloud Run",
                    "category": "compute",
                },
                {
                    "name": "Trips database",
                    "purpose": "Stores users, trips and seat requests.",
                    "cloud_service": "Firestore",
                    "category": "database",
                },
                {
                    "name": "App secrets",
                    "purpose": "Holds API keys outside the code.",
                    "cloud_service": "Secret Manager",
                    "category": "security",
                },
                {
                    "name": "Container images",
                    "purpose": "Stores the backend image Cloud Run starts.",
                    "cloud_service": "Artifact Registry",
                    "category": "storage",
                },
            ],
            "usage": [
                _u(
                    "Cloud Run",
                    "cloud_run_requests.requests",
                    1_500_000,
                    "month",
                    "requests",
                    "5,000 users, about 10 visits each, about 30 API calls per visit.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.cpu_vcpu_seconds",
                    90_000,
                    "month",
                    "vCPU-seconds",
                    "About 60 ms of CPU per request.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.memory_gib_seconds",
                    180_000,
                    "month",
                    "GiB-seconds",
                    "A 0.5 GiB instance held for roughly a quarter of a second per request.",
                ),
                _u(
                    "Firestore",
                    "firestore.reads",
                    40_000,
                    "day",
                    "reads",
                    "About 8 reads per active user per day.",
                ),
                _u(
                    "Firestore",
                    "firestore.writes",
                    8_000,
                    "day",
                    "writes",
                    "Trip posts, seat requests and status changes.",
                ),
                _u(
                    "Firestore",
                    "firestore.deletes",
                    500,
                    "day",
                    "deletes",
                    "Cancelled trips.",
                ),
                _u(
                    "Firestore",
                    "firestore.storage_gib",
                    0.3,
                    "month",
                    "GiB",
                    "Small text documents.",
                ),
                _u(
                    "Secret Manager",
                    "secret_manager.active_secret_versions",
                    3,
                    "month",
                    "versions",
                    "Database and notification keys.",
                ),
                _u(
                    "Secret Manager",
                    "secret_manager.access_operations",
                    3_000,
                    "month",
                    "operations",
                    "Reads at instance start.",
                ),
                _u(
                    "Artifact Registry",
                    "artifact_registry.storage_gb_month",
                    0.4,
                    "month",
                    "GB",
                    "Two or three image versions.",
                ),
            ],
            "free_tier_path": [_STEP_CLOUD_RUN, _STEP_FIRESTORE, _STEP_SECRETS],
            "risks": [
                _risk(
                    "High",
                    "Unbounded Firestore reads",
                    "A screen that loads every trip reads the whole collection on each visit and can pass the 50,000 free reads per day quickly.",
                    "Paginate with a limit of about 20, query only upcoming trips and cache results in the browser.",
                ),
                _risk(
                    "Medium",
                    "Cloud Run minimum instances above 0",
                    "Minimum instances are billed while idle, so a student project can be charged overnight.",
                    "Keep minimum instances at 0 and accept a short cold start.",
                ),
                _risk(
                    "Low",
                    "No billing alert",
                    "Without a budget alert you only notice a surprise charge on the invoice. Alerts do not stop spending.",
                    "Create a small budget alert in Billing and check usage weekly.",
                ),
            ],
            "assumptions": [
                PRESET_ASSUMPTION,
                "Firebase Hosting for the frontend is not in pricing.json, so it is not costed here.",
                "Traffic is assumed to be evenly spread across the month.",
            ],
        },
    },
    "Lahore Food Rescue": {
        "description": (
            "A platform where restaurants and wedding halls in Lahore post surplus "
            "food with a photo, and volunteers claim pickups. Photo uploads, "
            "pickup tracking and a small admin dashboard."
        ),
        "audit": {
            "project_name": "Lahore Food Rescue",
            "project_summary": "Donors post surplus food with photos, volunteers claim pickups. Photos live in Cloud Storage, listings in Firestore, logic on Cloud Run.",
            "mermaid_diagram": (
                "graph TD\n"
                "D[Donor] --> W[React web app]\n"
                "V[Volunteer] --> W\n"
                "W -->|HTTPS| A[FastAPI on Cloud Run]\n"
                "A --> F[Firestore listings and pickups]\n"
                "A --> P[Cloud Storage photos]\n"
                "A --> S[Secret Manager]"
            ),
            "components": [
                {
                    "name": "React web app",
                    "purpose": "Donors post food, volunteers browse and claim.",
                    "cloud_service": "Firebase Hosting (not priced here)",
                    "category": "networking",
                },
                {
                    "name": "FastAPI backend",
                    "purpose": "Validates posts and assigns pickups.",
                    "cloud_service": "Cloud Run",
                    "category": "compute",
                },
                {
                    "name": "Listings database",
                    "purpose": "Stores listings, claims and volunteer profiles.",
                    "cloud_service": "Firestore",
                    "category": "database",
                },
                {
                    "name": "Photo storage",
                    "purpose": "Keeps the photo uploaded with each listing.",
                    "cloud_service": "Cloud Storage",
                    "category": "storage",
                },
                {
                    "name": "App secrets",
                    "purpose": "Holds keys outside the code.",
                    "cloud_service": "Secret Manager",
                    "category": "security",
                },
            ],
            "usage": [
                _u(
                    "Cloud Run",
                    "cloud_run_requests.requests",
                    800_000,
                    "month",
                    "requests",
                    "Volunteers refresh the listing page often.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.cpu_vcpu_seconds",
                    60_000,
                    "month",
                    "vCPU-seconds",
                    "Light request handling.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.memory_gib_seconds",
                    120_000,
                    "month",
                    "GiB-seconds",
                    "0.5 GiB instance.",
                ),
                _u(
                    "Firestore",
                    "firestore.reads",
                    60_000,
                    "day",
                    "reads",
                    "Live listing pages read many documents per refresh.",
                ),
                _u(
                    "Firestore",
                    "firestore.writes",
                    6_000,
                    "day",
                    "writes",
                    "New listings and claims.",
                ),
                _u(
                    "Firestore",
                    "firestore.storage_gib",
                    0.2,
                    "month",
                    "GiB",
                    "Text only.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.storage_gb_month",
                    4,
                    "month",
                    "GB-months",
                    "About 2,000 photos at 2 MB.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.class_a_operations",
                    3_000,
                    "month",
                    "operations",
                    "Photo uploads.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.class_b_operations",
                    30_000,
                    "month",
                    "operations",
                    "Photo downloads.",
                ),
                _u(
                    "Secret Manager",
                    "secret_manager.active_secret_versions",
                    2,
                    "month",
                    "versions",
                    "Two keys.",
                ),
            ],
            "free_tier_path": [_STEP_CLOUD_RUN, _STEP_FIRESTORE, _STEP_STORAGE],
            "risks": [
                _risk(
                    "High",
                    "Publicly readable photo bucket",
                    "Making the bucket public to show photos also exposes everything in it and lets anyone drive up download costs.",
                    "Keep uniform bucket-level access, serve photos through short-lived signed URLs and never commit service-account keys.",
                ),
                _risk(
                    "Medium",
                    "Listing pages exceed free daily reads",
                    "At this sample volume reads pass the 50,000 per day free quota, and the paid Firestore rate is not verified here, so the cost shows as unknown.",
                    "Cache the listing for 30 seconds and read only open listings.",
                ),
                _risk(
                    "Low",
                    "Large original photos",
                    "Phone photos can be 5 MB or more, which fills the 5 GB free storage fast.",
                    "Resize photos in the browser to about 1 MB before upload.",
                ),
            ],
            "assumptions": [
                PRESET_ASSUMPTION,
                "The reads figure is deliberately above the free daily quota to show an unknown cost.",
                "Firebase Hosting for the frontend is not in pricing.json, so it is not costed here.",
            ],
        },
    },
    "E-Commerce MVP": {
        "description": (
            "A small online store for a student fashion brand in Karachi: product "
            "catalogue with images, cart, order tracking and an admin panel. "
            "Payments go through a third-party gateway."
        ),
        "audit": {
            "project_name": "E-Commerce MVP",
            "project_summary": "A storefront with catalogue, cart and orders. Product images sit in Cloud Storage, orders in Firestore, and a payment gateway handles money.",
            "mermaid_diagram": (
                "graph TD\n"
                "C[Customer browser] --> W[React storefront]\n"
                "W -->|HTTPS| A[FastAPI on Cloud Run]\n"
                "A --> F[Firestore catalogue and orders]\n"
                "A --> I[Cloud Storage product images]\n"
                "A --> S[Secret Manager gateway keys]\n"
                "A -->|payment request| P[Payment gateway - external]"
            ),
            "components": [
                {
                    "name": "React storefront",
                    "purpose": "Catalogue, cart and checkout pages.",
                    "cloud_service": "Firebase Hosting (not priced here)",
                    "category": "networking",
                },
                {
                    "name": "FastAPI backend",
                    "purpose": "Prices carts, creates orders and talks to the gateway.",
                    "cloud_service": "Cloud Run",
                    "category": "compute",
                },
                {
                    "name": "Catalogue and orders",
                    "purpose": "Stores products, carts and order status.",
                    "cloud_service": "Firestore",
                    "category": "database",
                },
                {
                    "name": "Product images",
                    "purpose": "Holds product photos.",
                    "cloud_service": "Cloud Storage",
                    "category": "storage",
                },
                {
                    "name": "Gateway keys",
                    "purpose": "Keeps payment keys out of code.",
                    "cloud_service": "Secret Manager",
                    "category": "security",
                },
            ],
            "usage": [
                _u(
                    "Cloud Run",
                    "cloud_run_requests.requests",
                    3_000_000,
                    "month",
                    "requests",
                    "Browsing is request heavy: about 600 requests per customer per month.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.cpu_vcpu_seconds",
                    200_000,
                    "month",
                    "vCPU-seconds",
                    "Price calculation and image URLs.",
                ),
                _u(
                    "Cloud Run",
                    "cloud_run_requests.memory_gib_seconds",
                    380_000,
                    "month",
                    "GiB-seconds",
                    "0.5 GiB instance.",
                ),
                _u(
                    "Firestore",
                    "firestore.reads",
                    120_000,
                    "day",
                    "reads",
                    "Catalogue pages read many products.",
                ),
                _u(
                    "Firestore",
                    "firestore.writes",
                    15_000,
                    "day",
                    "writes",
                    "Carts and orders.",
                ),
                _u(
                    "Firestore",
                    "firestore.deletes",
                    1_000,
                    "day",
                    "deletes",
                    "Abandoned carts.",
                ),
                _u(
                    "Firestore",
                    "firestore.storage_gib",
                    0.8,
                    "month",
                    "GiB",
                    "Products and orders.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.storage_gb_month",
                    8,
                    "month",
                    "GB-months",
                    "About 2,000 product images at 4 MB.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.class_a_operations",
                    4_000,
                    "month",
                    "operations",
                    "Admin image uploads.",
                ),
                _u(
                    "Cloud Storage",
                    "cloud_storage.class_b_operations",
                    70_000,
                    "month",
                    "operations",
                    "Image downloads.",
                ),
                _u(
                    "Secret Manager",
                    "secret_manager.active_secret_versions",
                    4,
                    "month",
                    "versions",
                    "Gateway and database keys.",
                ),
                _u(
                    "Secret Manager",
                    "secret_manager.access_operations",
                    8_000,
                    "month",
                    "operations",
                    "Reads at instance start.",
                ),
                _u(
                    "Artifact Registry",
                    "artifact_registry.storage_gb_month",
                    0.5,
                    "month",
                    "GB",
                    "A few image versions.",
                ),
            ],
            "free_tier_path": [_STEP_CLOUD_RUN, _STEP_FIRESTORE, _STEP_STORAGE],
            "risks": [
                _risk(
                    "High",
                    "Payment keys in code or logs",
                    "Gateway keys committed to Git or printed in logs can be stolen and used to take payments or refunds.",
                    "Store keys in Secret Manager, never log request bodies and rotate a key if it was ever exposed.",
                ),
                _risk(
                    "Medium",
                    "Request volume passes the free allowance",
                    "At this sample volume requests, CPU and memory pass their free amounts, so part of the bill is real.",
                    "Cache catalogue responses and serve static pages from hosting instead of the API.",
                ),
                _risk(
                    "Low",
                    "Images outside the free storage regions",
                    "Cloud Storage free tier covers only three US regions and 5 GB, and this sample stores 8 GB.",
                    "Compress images, delete unused ones and keep the bucket in us-central1 for the free allowance.",
                ),
            ],
            "assumptions": [
                PRESET_ASSUMPTION,
                "The payment gateway and Firebase Hosting are not in pricing.json, so they are not costed here.",
                "Part of the usage is deliberately above the free allowances to show paid and unknown lines.",
            ],
        },
    },
}

PRESET_NAMES: list[str] = list(_PRESET_DATA)
PRESET_DESCRIPTIONS: dict[str, str] = {
    k: v["description"] for k, v in _PRESET_DATA.items()
}
PRESETS: dict[str, CloudAuditResponse] = {
    k: CloudAuditResponse.model_validate(v["audit"]) for k, v in _PRESET_DATA.items()
}


def get_preset(name: str) -> CloudAuditResponse:
    """A fully local sample. Needs no API key, network or Gemini call."""
    if name not in PRESETS:
        raise KeyError(f"Unknown preset: {name}")
    return PRESETS[name].model_copy(deep=True)
