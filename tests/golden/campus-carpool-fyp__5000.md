# Cloud audit: Campus Carpool FYP
*Source: Illustrative sample, not Gemini output. Estimates only, not a quote.*

A student carpool app: a React site talks to a FastAPI backend on Cloud Run, with trips and users stored in Firestore.

## Architecture
- **React web app** (Firebase Hosting (not priced here)): The pages students use to post and find trips.
- **FastAPI backend** (Cloud Run): Matches riders with drivers and enforces rules.
- **Trips database** (Firestore): Stores users, trips and seat requests.
- **App secrets** (Secret Manager): Holds API keys outside the code.
- **Container images** (Artifact Registry): Stores the backend image Cloud Run starts.

```mermaid
graph TD
U["Student browser"]
W["React web app"]
A["FastAPI on Cloud Run"]
F["Firestore trips and users"]
S["Secret Manager"]
R["Artifact Registry"]
U --> W
W -->|HTTPS| A
A --> F
A --> S
R --> A
```

## Monthly cost estimate (5,000 monthly users)
| Item | Monthly usage | Before free tier | After free tier | Status |
|---|---|---|---|---|
| Cloud Run: 1,000,000 requests / month | 1,500,000 | $0.60 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: vCPU-second (active time) | 90,000 | $2.16 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: GiB-second (active time) | 180,000 | $0.45 | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: reads | 1,200,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: writes | 240,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: deletes | 15,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: GiB stored | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Secret Manager: versions / month | 3 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Secret Manager: operations / month | 3,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Artifact Registry: GB-month | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |

**Total after free tier: $0.00 (about Rs. 0 at 278 PKR/USD)**

## Free-tier path
- **Cloud Run**: Run the FastAPI backend on Cloud Run with request-based billing and 0 minimum instances. Eligibility: Free requests, vCPU-seconds and GiB-seconds apply per billing account each month; usage above them is billed. Regions: The free tier is applied as a spend discount at Tier 1 prices, so a Tier 1 region such as us-central1 matches the estimate. A US region adds latency for users in Pakistan. Limits: 2M requests, 180,000 vCPU-seconds and 360,000 GiB-seconds per month. Beyond that, usage is charged at the listed rates.
- **Firestore**: Use Firestore for app data and keep queries paginated. Eligibility: The free quota applies per project. Regions: Check the database location when you create it; it cannot be changed later. Limits: 1 GiB storage, plus per day: 50,000 reads, 20,000 writes and 20,000 deletes. Paid rates are not verified in this app.
- **Secret Manager and Artifact Registry**: Keep keys in Secret Manager and delete old container images. Eligibility: Both have small monthly free allowances per billing account. Regions: Allowances are not region-restricted in the documentation checked; confirm before relying on them. Limits: 6 active secret versions and 10,000 access operations; 0.5 GB of Artifact Registry storage. Paid rates are not verified in this app.

## Top 3 risks
- **[High] Unbounded Firestore reads**: A screen that loads every trip reads the whole collection on each visit and can pass the 50,000 free reads per day quickly. Fix: Paginate with a limit of about 20, query only upcoming trips and cache results in the browser.
- **[Medium] Cloud Run minimum instances above 0**: Minimum instances are billed while idle, so a student project can be charged overnight. Fix: Keep minimum instances at 0 and accept a short cold start.
- **[Low] No billing alert**: Without a budget alert you only notice a surprise charge on the invoice. Alerts do not stop spending. Fix: Create a small budget alert in Billing and check usage weekly.

## Assumptions
- Sample usage figures are made-up assumptions for 5,000 monthly users, not real user data.
- Firebase Hosting for the frontend is not in pricing.json, so it is not costed here.
- Traffic is assumed to be evenly spread across the month.
- Usage figures are assumptions, not measured user data. They are stated for 5,000 monthly users and scaled linearly with the slider. Linear scaling is a simplified estimate: real costs depend on usage patterns, caching, traffic spikes and how resources behave.
- A month is treated as 30 days and daily usage as evenly spread. Daily free quotas (for example Firestore reads) are compared per day, not averaged over the month.
- Free allowances apply per billing account and only in eligible regions. Free tier is not guaranteed zero-cost hosting and can change with notice.
