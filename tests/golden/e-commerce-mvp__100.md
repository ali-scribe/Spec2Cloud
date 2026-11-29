# Cloud audit: E-Commerce MVP
*Source: Illustrative sample, not Gemini output. Estimates only, not a quote.*

A storefront with catalogue, cart and orders. Product images sit in Cloud Storage, orders in Firestore, and a payment gateway handles money.

## Architecture
- **React storefront** (Firebase Hosting (not priced here)): Catalogue, cart and checkout pages.
- **FastAPI backend** (Cloud Run): Prices carts, creates orders and talks to the gateway.
- **Catalogue and orders** (Firestore): Stores products, carts and order status.
- **Product images** (Cloud Storage): Holds product photos.
- **Gateway keys** (Secret Manager): Keeps payment keys out of code.

```mermaid
graph TD
C["Customer browser"]
W["React storefront"]
A["FastAPI on Cloud Run"]
F["Firestore catalogue and orders"]
I["Cloud Storage product images"]
S["Secret Manager gateway keys"]
P["Payment gateway - external"]
C --> W
W -->|HTTPS| A
A --> F
A --> I
A --> S
A -->|payment request| P
```

## Monthly cost estimate (100 monthly users)
| Item | Monthly usage | Before free tier | After free tier | Status |
|---|---|---|---|---|
| Cloud Run: 1,000,000 requests / month | 60,000 | $0.02 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: vCPU-second (active time) | 4,000 | $0.10 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: GiB-second (active time) | 7,600 | $0.02 | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: reads | 72,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: writes | 9,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: deletes | 600 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: GiB stored | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: GB-month | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: operations / month | 80 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: operations / month | 1,400 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Secret Manager: versions / month | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Secret Manager: operations / month | 160 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Artifact Registry: GB-month | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |

**Total after free tier: $0.00 (about Rs. 0 at 278 PKR/USD)**

## Free-tier path
- **Cloud Run**: Run the FastAPI backend on Cloud Run with request-based billing and 0 minimum instances. Eligibility: Free requests, vCPU-seconds and GiB-seconds apply per billing account each month; usage above them is billed. Regions: The free tier is applied as a spend discount at Tier 1 prices, so a Tier 1 region such as us-central1 matches the estimate. A US region adds latency for users in Pakistan. Limits: 2M requests, 180,000 vCPU-seconds and 360,000 GiB-seconds per month. Beyond that, usage is charged at the listed rates.
- **Firestore**: Use Firestore for app data and keep queries paginated. Eligibility: The free quota applies per project. Regions: Check the database location when you create it; it cannot be changed later. Limits: 1 GiB storage, plus per day: 50,000 reads, 20,000 writes and 20,000 deletes. Paid rates are not verified in this app.
- **Cloud Storage**: Store uploads in a regional bucket in a free-tier US region. Eligibility: The free tier covers regional storage in the listed US regions only. Regions: Only us-east1, us-west1 and us-central1 qualify, combined across the three. A bucket elsewhere gets no free allowance. Limits: 5 GB-months, 5,000 Class A and 50,000 Class B operations per month. Paid rates are not verified in this app.

## Top 3 risks
- **[High] Payment keys in code or logs**: Gateway keys committed to Git or printed in logs can be stolen and used to take payments or refunds. Fix: Store keys in Secret Manager, never log request bodies and rotate a key if it was ever exposed.
- **[Medium] Request volume passes the free allowance**: At this sample volume requests, CPU and memory pass their free amounts, so part of the bill is real. Fix: Cache catalogue responses and serve static pages from hosting instead of the API.
- **[Low] Images outside the free storage regions**: Cloud Storage free tier covers only three US regions and 5 GB, and this sample stores 8 GB. Fix: Compress images, delete unused ones and keep the bucket in us-central1 for the free allowance.

## Assumptions
- Sample usage figures are made-up assumptions for 5,000 monthly users, not real user data.
- The payment gateway and Firebase Hosting are not in pricing.json, so they are not costed here.
- Part of the usage is deliberately above the free allowances to show paid and unknown lines.
- Usage figures are assumptions, not measured user data. They are stated for 5,000 monthly users and scaled linearly with the slider. Linear scaling is a simplified estimate: real costs depend on usage patterns, caching, traffic spikes and how resources behave.
- A month is treated as 30 days and daily usage as evenly spread. Daily free quotas (for example Firestore reads) are compared per day, not averaged over the month.
- Free allowances apply per billing account and only in eligible regions. Free tier is not guaranteed zero-cost hosting and can change with notice.
