# Cloud audit: Lahore Food Rescue
*Source: Illustrative sample, not Gemini output. Estimates only, not a quote.*

Donors post surplus food with photos, volunteers claim pickups. Photos live in Cloud Storage, listings in Firestore, logic on Cloud Run.

## Architecture
- **React web app** (Firebase Hosting (not priced here)): Donors post food, volunteers browse and claim.
- **FastAPI backend** (Cloud Run): Validates posts and assigns pickups.
- **Listings database** (Firestore): Stores listings, claims and volunteer profiles.
- **Photo storage** (Cloud Storage): Keeps the photo uploaded with each listing.
- **App secrets** (Secret Manager): Holds keys outside the code.

```mermaid
graph TD
D["Donor"]
W["React web app"]
V["Volunteer"]
A["FastAPI on Cloud Run"]
F["Firestore listings and pickups"]
P["Cloud Storage photos"]
S["Secret Manager"]
D --> W
V --> W
W -->|HTTPS| A
A --> F
A --> P
A --> S
```

## Monthly cost estimate (5,000 monthly users)
| Item | Monthly usage | Before free tier | After free tier | Status |
|---|---|---|---|---|
| Cloud Run: 1,000,000 requests / month | 800,000 | $0.32 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: vCPU-second (active time) | 60,000 | $1.44 | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Run: GiB-second (active time) | 120,000 | $0.30 | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: reads | 1,800,000 | unknown | unknown (billable usage, price not verified) | unknown_price |
| Firestore: writes | 180,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Firestore: GiB stored | 0 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: GB-month | 4 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: operations / month | 3,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Cloud Storage: operations / month | 30,000 | unknown | $0.00 (within verified free allowance) | within_free_allowance |
| Secret Manager: versions / month | 2 | unknown | $0.00 (within verified free allowance) | within_free_allowance |

**Total after free tier: at least $0.00 (about Rs. 0 at 278 PKR/USD)**

## Free-tier path
- **Cloud Run**: Run the FastAPI backend on Cloud Run with request-based billing and 0 minimum instances. Eligibility: Free requests, vCPU-seconds and GiB-seconds apply per billing account each month; usage above them is billed. Regions: The free tier is applied as a spend discount at Tier 1 prices, so a Tier 1 region such as us-central1 matches the estimate. A US region adds latency for users in Pakistan. Limits: 2M requests, 180,000 vCPU-seconds and 360,000 GiB-seconds per month. Beyond that, usage is charged at the listed rates.
- **Firestore**: Use Firestore for app data and keep queries paginated. Eligibility: The free quota applies per project. Regions: Check the database location when you create it; it cannot be changed later. Limits: 1 GiB storage, plus per day: 50,000 reads, 20,000 writes and 20,000 deletes. Paid rates are not verified in this app.
- **Cloud Storage**: Store uploads in a regional bucket in a free-tier US region. Eligibility: The free tier covers regional storage in the listed US regions only. Regions: Only us-east1, us-west1 and us-central1 qualify, combined across the three. A bucket elsewhere gets no free allowance. Limits: 5 GB-months, 5,000 Class A and 50,000 Class B operations per month. Paid rates are not verified in this app.

## Top 3 risks
- **[High] Publicly readable photo bucket**: Making the bucket public to show photos also exposes everything in it and lets anyone drive up download costs. Fix: Keep uniform bucket-level access, serve photos through short-lived signed URLs and never commit service-account keys.
- **[Medium] Listing pages exceed free daily reads**: At this sample volume reads pass the 50,000 per day free quota, and the paid Firestore rate is not verified here, so the cost shows as unknown. Fix: Cache the listing for 30 seconds and read only open listings.
- **[Low] Large original photos**: Phone photos can be 5 MB or more, which fills the 5 GB free storage fast. Fix: Resize photos in the browser to about 1 MB before upload.

## Assumptions
- Sample usage figures are made-up assumptions for 5,000 monthly users, not real user data.
- The reads figure is deliberately above the free daily quota to show an unknown cost.
- Firebase Hosting for the frontend is not in pricing.json, so it is not costed here.
- Usage figures are assumptions, not measured user data. They are stated for 5,000 monthly users and scaled linearly with the slider. Linear scaling is a simplified estimate: real costs depend on usage patterns, caching, traffic spikes and how resources behave.
- A month is treated as 30 days and daily usage as evenly spread. Daily free quotas (for example Firestore reads) are compared per day, not averaged over the month.
- Free allowances apply per billing account and only in eligible regions. Free tier is not guaranteed zero-cost hosting and can change with notice.
- 1 line(s) have no verified price. The total is a minimum, not a full bill.
