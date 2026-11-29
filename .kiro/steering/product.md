---
inclusion: always
---
# Product: Spec2Cloud

**Pitch:** Describe your app. See your cloud architecture, estimated monthly bill in PKR, free deployment path and hidden cost traps before spending a rupee.

**Users:** Pakistani CS students, final-year project builders, hackathon participants, budget-limited beginners. They can build apps but cannot predict cloud cost.

**Category:** Best Use of Google Gemini API + Real-World Cloud Skills. Judges care most about impact and demo quality, then creativity. Reason: this decides what we cut when time runs out.

## Demo flow (about 45 seconds, must work offline)
1. Open the app, click the "Campus Carpool FYP" preset (others: "Lahore Food Rescue", "E-Commerce MVP").
2. Click Generate. Online uses Gemini; offline loads that preset's local sample.
3. Show the architecture diagram.
4. Show the USD and PKR estimate; move the "Monthly users" slider.
5. Show the free-tier path with eligibility and region limits.
6. Show the three risk warnings; download `cloud-audit.md`.

## Must-have
Architecture generator, cost simulator (Python math, `pricing.json`), free-tier path plus three risks, 3 offline presets, four KPI metrics, `cloud-audit.md` download.

## Nice-to-have (only if time remains)
Before/after free-tier cost chart, upload of a .md/.txt spec.

## Never
No auth, database, provisioning, Terraform, multi-cloud or live billing. Never promise permanently free hosting. Never invent prices, quotas, rates or statistics. Offline results are labelled "illustrative sample, not Gemini output". Stitch sample numbers ($12.40, Rs. 3,450) are illustrative only; shown numbers come from Python and `pricing.json`.
