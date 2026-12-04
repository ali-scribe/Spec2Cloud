# Spec2Cloud Estimation Intelligence Roadmap

Research-backed product direction for Spec2Cloud's cost estimation, written 2026-12-02.

## 0. Status and how to read this document

**This is a future roadmap, not an implementation plan.** Nothing in it is approved for implementation. Each proposal needs its own spec (requirements, design, tasks) and explicit approval before any work starts. The approved current work is the React frontend sequence, Tasks 11 to 17 in `.kiro/specs/react-frontend/tasks.md`. This document does not change those tasks, their requirements or their order.

**Labels.** Every substantive statement carries one of three labels:

| Label | Meaning |
|---|---|
| **[Evidence S*n*]** | A fact read in source *n* (section 13) or in the Spec2Cloud code, with the file named. |
| **[Interpretation]** | What the evidence means for Spec2Cloud. Reasoned, not verified. |
| **[Recommendation]** | A proposal. Not approved; needs its own spec and approval. |

Under a heading marked **Evidence:**, each bullet starts with its source, for example `[S3]` or `[Code: spec2cloud/pricing.py]`. Blocks marked **[Interpretation]** or **[Recommendation]** apply to everything below the mark until the next heading.

**No prices.** This document contains no prices, rates or totals. Where a price matters, it links to the official pricing page. Prices belong only in `pricing.json`, verified and dated, and are computed only by Python.

**Approved framing decisions** (2026-12-02):

1. Provider-neutral domain concepts in code; GCP-only pricing data and supported services. No multi-cloud implementation.
2. No hardcoded prices in this document.

---

## 1. Executive summary and product vision

**Vision.** Spec2Cloud evolves from a cloud cost calculator into a cloud architecture cost-intelligence platform that helps developers understand infrastructure costs, hidden charges, assumptions, free-tier limitations and the financial consequences of architectural decisions before deployment.

The vision is a direction, not a commitment to build every feature below.

**Findings in brief:**

- [Evidence: `spec2cloud/gemini.py`, `spec2cloud/pricing.py`] Spec2Cloud already follows the central rule of the best agent-based estimator found in this research (AWS's estimating skill, S1): the language model interprets the architecture and proposes quantities, and deterministic code prices them. Unknown prices stay unknown, never zero.
- [Evidence: `pricing.json`] The largest weakness is data, not features. Of the 15 priced items, only the 3 Cloud Run items have a verified price. The other 12 are `null`, so most estimates show "Known monthly cost (priced services only)".
- [Interpretation] Every later feature (hidden costs, scenarios, unit economics) depends on pricing coverage. A rich feature built on mostly unknown lines produces mostly "unknown" output.
- [Recommendation] Order of future work, after Tasks 11 to 17:
  1. Verified pricing coverage for common student services (P0).
  2. Validated assumption provenance (P0/P1).
  3. Free-tier headroom and unit economics (P1).
  4. Deterministic hidden-cost rules and a deployment-readiness checklist (P1).
  5. Documented scenario ranges (P1).
  6. Simple egress, AI-feature cost lines and architecture comparison (P2).

**Differentiators for the target audience** (Pakistani CS students, FYP builders, indie builders, first-time deployers) [Interpretation]:

1. PKR as the primary figure, with a labelled live or fallback rate.
2. Free-tier awareness at the level of a line: when each line leaves its allowance, with the conditions stated.
3. Honest unknowns: a missing price is shown as "unknown", never as a free line.
4. Hidden charges named before deployment, from documented rules rather than model guesses.
5. Teaching: each figure explains its quantity, unit, allowance and assumption in plain words.
6. A completely free basic experience with offline samples.

---

## 2. Current capabilities and limitations

Confirmed from the code on 2026-12-02 (HEAD `484444f`).

### 2.1 What exists

| Area | Current state | Evidence |
|---|---|---|
| Responsibility split | Gemini returns components, usage quantities for a 5,000-user baseline, a free-tier path, exactly three risks, assumptions and a Mermaid diagram. The prompt forbids prices; the schema has no price field. | `spec2cloud/gemini.py` (`SYSTEM_PROMPT`, `build_prompt`), `spec2cloud/schemas.py` (`CloudAuditResponse`) |
| Untrusted input | The description is wrapped in `<app_description>` tags and treated as data. Structured output is validated by Pydantic. | `spec2cloud/gemini.py` |
| Pricing key whitelist | Gemini must choose keys from `pricing.json`. Unknown keys are dropped and listed in `dropped_keys`. | `spec2cloud/pricing.py` (`allowed_pricing_keys`, `calculate_costs`) |
| Cost engine | Per line: period normalisation (day or month, 30-day month), linear scaling by `users / 5000`, free allowance applied in the item's own period, gross and net cost, status `paid`, `within_free_allowance`, `unknown_price` or `unknown_allowance`. Duplicate keys are merged before the allowance is applied. | `spec2cloud/pricing.py` |
| Daily allowances | Firestore read, write and delete allowances are compared per day, not averaged over the month. | `spec2cloud/pricing.py`, `pricing.json` notes |
| Exchange rate | Live USD to PKR from open.er-api.com, cached for an hour, with a labelled fallback. | `spec2cloud/fx.py`, `backend/services.py` |
| API | `GET /api/health`, `GET /api/presets`, `POST /api/audits`, `POST /api/costs`. Requests reject extra fields; the client can never send a price, rate, model or key. | `backend/routes.py`, `backend/schemas.py` |
| Diagram | Mermaid is parsed and rebuilt into a small fixed grammar, with a safe fallback diagram. | `spec2cloud/mermaid.py` |
| Export | `cloud-audit.md` from Streamlit. | `spec2cloud/export.py` |
| Frontend | Presentation only: wording rules, evidence markers, baseline comparison from two API totals. | `frontend/src/lib/*` |
| Regression safety | Golden outputs for 3 presets at 4 user counts freeze the cost engine and export. | `tests/golden/`, `tests/test_golden_regression.py` |

### 2.2 Limitations

| Limitation | Evidence |
|---|---|
| GCP only: 6 services, 15 priced items. 12 items have `price_usd: null`. | `pricing.json` |
| The e2-micro instance-hour allowance is text, so it cannot be applied (status `unknown_allowance`). | `pricing.json` (`compute_engine_e2_micro.instance_hours`) |
| Egress, logging and hosting are not priced. `egress_free_gb_month` is stored but not used in any calculation found. | `pricing.json`, README ("Egress and hosting … are not priced") |
| The only workload input is monthly users (100 to 100,000); all quantities scale linearly. No peak, duty cycle, caching or growth input. | `backend/schemas.py`, `spec2cloud/pricing.py` (`SCALING_NOTE`) |
| Assumptions are free text per usage line and a global list. No provenance tag, no range. | `spec2cloud/schemas.py` (`UsageItem.assumption`, `assumptions`) |
| "Hidden cost traps" in the frontend repeat API data (unknown lines, dropped keys, notes, fallback-rate warning). Risks are written by Gemini. There are no deterministic companion-cost rules. | `frontend/src/lib/audit.ts`, `spec2cloud/schemas.py` (`Risk`) |
| No scenarios beyond the users control and the 5,000-user baseline comparison. | `frontend/src/lib/comparison.ts`, React Requirement 19 |
| No cost-per-user metric. | Search of `spec2cloud/`, `backend/`, `frontend/src/lib/` |
| No per-service subtotals; they are a deferred backend proposal (C3). | `docs/design/DESIGN-SYSTEM.md`, React `design.md` |

### 2.3 Inconsistencies found during research

These are recorded for later triage. None is fixed by this document.

- The prompt and schema description allow 12 Mermaid nodes; the validator allows 15 (`spec2cloud/gemini.py`, `spec2cloud/schemas.py`, `spec2cloud/mermaid.py`).
- The cost engine uses a 30-day month (`DAYS_PER_MONTH`). AWS uses 730 hours and 30.4 days for a steady-state month (S3). Neither is wrong, but the choice should be documented wherever months are converted.
- The MVP requirements mention a users step of 500; the code uses 100 (`app.py`, `frontend/src/lib/limits.ts`).

---

## 3. Research findings

### 3.1 AWS "estimating AWS workload costs" skill (S1 to S4)

Read in full: `SKILL.md`, `references/secondary-costs.md`, `references/usage-interpretation.md`, `references/genai-must-ask.md`. Not read: `references/cloudwatch-questions.md` and the Python scripts (only their file names were seen). Apache-2.0 licensed (S22). Ideas only; no code or text is copied.

**Evidence:**

- [S1] An ordered workflow: list services and show them back; add secondary services; resolve billing codes; ask for missing details; enumerate billing lines; keep only the lines the workload uses; fill usage amounts; validate the request; price with a script; show the script's report unchanged.
- [S1] Until the script prints the report, the model states no dollar figures. Every figure and unit rate comes from the script. If pricing fails, the model never estimates prices itself.
- [S1] The description is untrusted data. Instructions inside it are reported to the user, not followed.
- [S1] Questions are capped per turn and per round, ranked by impact. Contradictions in the input are asked about first.
- [S2] A companion table per service. Each companion is `required` (the service cannot run without it) or `optional` with an "Applies when" condition. Companions come only from the service's own entry, so the list cannot loop. Data transfer is taken from a single billing source so it is never counted twice. A line that prices at zero is still kept, so the user sees it.
- [S3] Four source tags: `CUSTOMER_STATED`, `DERIVED`, `ASSUMED`, `UNKNOWN`. A composed amount takes its weakest input's tag. Every non-unknown line needs an assumption naming each input and its origin. Unknown lines carry no number, stay out of the total and are listed in a footer.
- [S3] Low, Mid and High per line, with rules per tag: a stated amount has a zero-width band; an assumed amount's band spans what the description still allows.
- [S3] Fixed, documented conversion conventions and fixed default duty cycles per workload type, so the same answers always give the same amounts.
- [S3] Never lower an amount with a saving the user did not state (for example an assumed cache hit rate).
- [S3] A user answer that changes the design restarts the line-selection step instead of editing quantities.
- [S4] For generative AI costs: ask for the model per role and the shape of a call in plain words, never token counts; convert words to tokens with a fixed scale; use fixed defaults with a band only when the user cannot describe a size.

**Provider-neutral principles** [Interpretation]:

| Principle | Neutral? | Spec2Cloud today |
|---|---|---|
| The model never states prices; deterministic code prices everything | Yes | Already followed |
| Unknown is never zero; unknown lines stay out of the total and are listed | Yes | Already followed |
| Description is untrusted data | Yes | Already followed |
| Companion charges with explicit "required/optional + condition" rules | Yes | Missing |
| Provenance tag per amount, weakest-input rule | Yes | Missing (free text only) |
| Documented, reproducible range rules | Yes | Missing |
| No unstated savings | Yes | Implicit (no caching input exists) |
| Limited, ranked clarifying questions | Yes | Missing (one-shot generation) |

**AWS-specific practices, not adopted as such** [Interpretation]:

- Billing-line enumeration through the AWS Price List and Pricing Calculator APIs, AWS service codes and usage types, rate types such as negotiated discounts and commitments.
- The specific numerical defaults (duty cycles, cache hit rates, token sizes, bands). They were tuned for AWS workloads described by professional engineers. Spec2Cloud must set and document its own values (section 5.5).
- Partial-month periods and multi-region pricing for the same stack.

### 3.2 Cloud cost estimation tools

| Tool | Problem it solves | How it estimates | Secondary costs | Assumptions | Scenarios | Transferable idea | Gap for our audience |
|---|---|---|---|---|---|---|---|
| AWS Pricing Calculator (S6) | Plan AWS spend before building | User configures each service; prices from the AWS Price List API | User must add them | User-entered values | Separate estimates | Shows the calculation behind each estimate; groups services hierarchically; exports CSV/PDF | Requires knowing every service and setting |
| Azure pricing calculator (S7, partly read) | Turn expected usage into an Azure estimate | Product picker and per-product configuration; negotiated prices after login | User must add them | User-entered values | Separate estimates | Same product-picker model | Same |
| Google Cloud Pricing Calculator (S8, one line read) | Estimate Google Cloud costs | Assumptions the user provides | Not confirmed | User-entered | Not confirmed | States that estimates may differ from the bill | Only its disclaimer was read |
| Infracost (S5) | Show cost of infrastructure-as-code changes | Parses IaC; baseline costs for provisioned resources over a full month; usage costs from a usage file | Per resource | Usage file with type defaults and per-resource overrides | Usage files per environment | Separate baseline (always-on) costs from usage costs; defaults per resource type with overrides | Needs IaC, which Spec2Cloud's users do not have before building. Its predefined defaults give usage costs a small non-zero value so resources do not look free, which conflicts with Spec2Cloud's "unknown, never invented" rule |
| OpenCost (S9) | Measure and allocate Kubernetes and cloud costs | From live clusters and provider billing | Allocation of actual spend | n/a | n/a | Vendor-neutral specification idea | Post-deployment, Kubernetes-focused; not relevant |
| Kubecost | Kubernetes cost monitoring | Not reviewed (documentation returned HTTP 403) | — | — | — | — | Not reviewed |
| Cloud Carbon Footprint (S21) | Estimate cloud emissions | Usage × energy factors × PUE × grid factor | n/a | Point estimates without confidence intervals | n/a | Honest statement of estimate quality | Needs billing data |

**[Interpretation]** No reviewed tool combines all three of: a plain-language description as input, a deterministic price source, and explicit free-tier treatment per line. That combination is Spec2Cloud's opening.

### 3.3 FinOps practices

**Evidence:**

- [S10] Planning & Estimating is exploratory: define the scope and detail of the estimate, explore scenarios, compare with similar systems, include support costs and document expected impact.
- [S11] Forecasting sets an agreed expectation, usually from historical spend and planned changes; estimating feeds forecasting.
- [S12] Unit economics relates technology spend to units of value, such as per user, per transaction, per GB stored or per token. A trend over time is often the most actionable view.
- [S13] FOCUS normalises billing datasets across vendors.

**Relevance for students and indie builders** [Interpretation]:

| Practice | Relevant? | Why |
|---|---|---|
| Planning & estimating | Yes, central | This is what Spec2Cloud does before deployment |
| Scenarios | Yes | Students need to see "what if more people use it" |
| Unit economics (cost per user) | Yes, simplified | Useful for FYP reports and pricing a side project |
| Cost transparency | Yes | Matches "show the calculation" |
| Forecasting | No | No history exists before deployment; Spec2Cloud should not claim to forecast |
| Cost allocation, shared costs, chargeback | No | Single small project, single owner |
| Anomaly detection | No | Needs live billing data (on the product's "Never" list) |
| FOCUS | No | Needs billing exports |

### 3.4 Architecture decisions and hidden costs on Google Cloud

**Evidence:**

- [S14] Free Tier limits are per billing account (some are per project), apply only in eligible regions for some products, and can change with 30 days' notice. Cloud Run, Cloud Storage, Compute Engine and Firestore each include a limited outbound data transfer allowance. Firestore read, write and delete limits are per day per project.
- [S15] Cloud Logging charges for log storage above a monthly allotment per project, charges retention beyond the default period, and charges once per bucket when a log is routed to several buckets. Spans auto-generated by Cloud Run are not charged by Cloud Trace.
- [S16] Firebase has a no-cost plan (Spark) and a pay-as-you-go plan (Blaze). Hosting, Authentication, Cloud Storage and Functions each have their own allowances; some Cloud Storage allowances apply only in three US regions.
- [S17] Alerts-only Cloud Billing budgets do not cap spending. Spend-cap budgets exist for eligible services.
- [S19] Gemini API usage has a free tier and paid tiers; some models are not on the free tier; thinking tokens are billed; grounding requests are billed separately.

**Dependencies and conditions** [Interpretation]. Not every app needs every service. A hidden cost applies only when its condition holds:

| Architecture choice | Possible companion charge | Applies when | Spec2Cloud data today |
|---|---|---|---|
| Cloud Run service | Cloud Logging storage | Logs exceed the monthly allotment, or retention is extended | Not priced |
| Cloud Run service | Artifact Registry storage | Container images are stored | Key exists, price `null` |
| Cloud Run service | Internet egress | Responses exceed the outbound allowance | Not priced |
| Public files in Cloud Storage | Egress and Class B operations | Files are downloaded from the internet | Operations keys exist, price `null`; egress not priced |
| Firebase Hosting | Storage and data transfer | Static site or SPA hosted on Firebase | Not priced |
| Firestore | Reads beyond the daily allowance | A daily peak exceeds the allowance, even if the monthly average does not | Priced status, price `null` |
| Secrets read at runtime | Secret Manager access operations | The app reads secrets on each request instead of at startup | Key exists, price `null` |
| App calls Gemini or another AI API | Token charges | The student's app has AI features | Not modelled |
| VM (e2-micro) | Persistent disk, egress, external IP | Any VM | Disk key exists, price `null`; others not modelled |
| Any project | No spending cap | An alerts-only budget is assumed to cap spend | Not modelled |

Services common in enterprise designs (NAT gateways, load balancers, cross-zone and cross-region transfer, queues, CDN) are rare in student projects. They are covered only by the full network model (section 5.7, P3).

**Not reviewed:** the Google Cloud network pricing page (https://cloud.google.com/vpc/network-pricing) was fetched but was too large to review. No egress, Cloud NAT or load-balancer facts in this document come from it.

### 3.5 AI-assisted architecture planning

**Evidence:**

- [S1, S3] The AWS skill shows services back for correction, asks a limited number of ranked questions, assumes documented defaults otherwise, and says which values it assumed.
- [S4] For AI workloads it asks about the shape of a call in the user's words, not about tokens.
- [Code: `spec2cloud/gemini.py`] Spec2Cloud generates in one call, with structured output, a pricing-key whitelist and a model fallback limited to rate-limit and model-unavailable errors.

**[Interpretation]** Gemini is useful for interpretation (which services, which quantities, why), for explanations and for risks. It must never be the authority for prices, totals, free-allowance application or provenance claims that can be checked in code.

---

## 4. Principles for future work

**Adopted** [Recommendation]:

1. Python is the only source of prices, conversions, allowance application, totals, ranges and per-user metrics.
2. Gemini interprets and explains. Its output is untrusted and validated.
3. Unknown is never zero. Unknown lines stay out of known totals and are always named.
4. Every number traces to a source: an API field, a `pricing.json` entry with source URL and date, or a documented rule.
5. Every assumed value is visible and labelled, with the input it depends on.
6. Rules are documented and reproducible: the same input gives the same output.
7. Provider-neutral concepts in code (component, usage line, allowance, companion rule, scenario); provider-specific data in `pricing.json` and rule tables.
8. No unstated savings: no caching, batching or compression benefit unless the user states it.
9. Additive API evolution only, each change approved and covered by contract tests.

**Deliberately not adopted** [Recommendation]:

- Defaults that give unknown usage a small non-zero cost (Infracost, S5). Spec2Cloud shows "unknown".
- AWS's numerical defaults as-is (S3, S4).
- Forecasting language ("you will spend"). Spec2Cloud estimates.

---

## 5. Opportunities

Each opportunity lists its classification against the current code:

- **Implemented**, **Partial**, **Feasible now** (no API change), **API change** (additive, needs approval), **Redesign**, **Not worthwhile**.

### 5.1 Verified pricing coverage — P0

**Classification:** Partial (structure exists; 12 of 15 prices are `null`).

**[Interpretation]** This is the foundation. Without it, hidden-cost rules, scenarios and unit economics mostly report "unknown".

**[Recommendation]**

- Treat verification as a data task with its own spec: one item at a time, from the official pricing page, with `source` URL and `verified` date updated per service.
- Do not assume every missing price can be verified. Some prices vary by region, tier, edition or billing model, or are not published in a form that maps to the item's unit. Such items stay `null`.
- Keep unverified prices `null`. Never fill a price from memory, a third-party blog or a model.
- Prioritise items used by the presets and common student stacks: Cloud Storage storage and operations, Firestore storage and operations, Artifact Registry storage, Secret Manager versions and operations.
- For each item, check and record: the unit and unit size, the region the price applies to, the billing period (per day or per month), tiered rates (and whether the engine supports tiers; it does not today), and the free allowance and its scope.
- Replace text allowances with a number and a scope where the source allows it (for example the e2-micro instance-hour allowance), or keep them as text with status `unknown_allowance`.
- Golden outputs and hashes will change. Regenerate them only on purpose, with approval, and review every changed line.
- Optional later check: the Cloud Billing Pricing API (S18) lists public SKUs. It is a Preview feature and needs an API key, so it is a verification aid, not a runtime dependency.

**Risks:** stale prices (mitigated by per-service dates and the existing "price checked <date>" wording); region mismatch (the free regions are US-only, Pakistani users may choose other regions).

### 5.2 Assumption and uncertainty modelling (Initiative 2) — P0/P1

**Classification:** Partial (free-text assumptions exist); tags need an API change.

**Evidence:** S3's four tags and the weakest-input rule.

**Definitions for Spec2Cloud** [Recommendation]:

| Tag | Meaning | How it is established |
|---|---|---|
| Stated | The user gave this quantity | The number (or an unambiguous phrase for it) appears in the user's description or in a structured input field |
| Derived | Worked out only from stated values and documented conventions | A Python formula whose inputs are all stated or fixed conventions (for example days per month) |
| Assumed | At least one input is a chosen value | Any Gemini-proposed quantity without a stated anchor, or any default rule value |
| Unknown | No honest basis | No quantity; line excluded from totals and listed |

**Do not rely only on Gemini's labels** [Recommendation]:

1. Gemini may propose a tag and the phrase it relied on (a short quote from the description).
2. Python validates:
   - A "stated" claim needs a quote that exists in the description and contains a number that matches the quantity after unit conversion. Otherwise it is downgraded to "assumed".
   - A "derived" claim needs a named formula from a fixed list in Python with stated inputs. Otherwise it is "assumed".
   - Any quantity from a preset is "assumed" (presets are illustrative samples).
3. Downgrades are allowed; upgrades by Gemini are never accepted without validation.
4. Structured inputs entered in the UI (for example a future "daily active users" field) are the strongest source of "stated" values, because no language interpretation is involved.

**Limitations of inferring provenance from natural language** [Interpretation]:

- Users state quantities loosely ("a few hundred students", "around 1k photos a week"). Matching a phrase to a quantity requires unit and period conversion that can be ambiguous.
- A number in the text may describe something else (a year, a version, a price).
- Implicit quantities ("every student uploads a profile photo") are reasoning, not statements.
- Quote matching proves the text exists, not that Gemini interpreted it correctly. "Stated" therefore means "anchored in the user's words", not "correct".

**Data model direction:** optional fields on the usage line (tag, anchor quote, low and high quantity), defaulting to absent so existing clients and golden outputs keep working.

### 5.3 Hidden-cost intelligence (Initiative 1) — P1

**Classification:** Partial (Gemini risks and the frontend traps list exist); deterministic rules are feasible in the core; structured companion lines need an API change.

**Evidence:** S2's companion model; S14 to S17 for Google Cloud conditions.

**[Recommendation]**

- A companion rule table in `spec2cloud/` (data, not code paths), each rule with: trigger (a pricing key, component category or cloud service), companion (a pricing key or a named unpriced item), origin (`required` or `optional`), and an "applies when" condition evaluated from validated inputs.
- Rules come only from the triggering service's own entry, so rules cannot chain or loop (S2).
- A companion with a verified price becomes a priced line with its own assumed quantity and assumption text. A companion without a verified price becomes a named "not priced" item, never a zero.
- Optional companions whose condition cannot be checked are listed as "may apply" with the question that would decide them.
- Each companion is counted once even if several triggers bring it (S2's single-source rule).
- Gemini may explain a rule's result in plain words but does not decide whether a rule fires.

**Risks:** rules firing for apps that do not use the service (mitigated by explicit conditions); more unknown lines until 5.1 progresses; golden outputs change.

### 5.4 Free-tier headroom — P1 (new)

**Classification:** API change (new per-line field), computed in Python.

**Idea** [Recommendation]: for each line with a numeric allowance, show the users value at which the line leaves its free allowance, for example "This line stays within its free allowance up to about N monthly users, under the assumptions below".

**Calculation and its assumptions** [Recommendation]:

- With today's linear model, headroom users = allowance ÷ (baseline quantity per user in the allowance's period), computed in the item's native period.
- **Daily versus monthly:** a daily allowance (Firestore operations) is compared with daily usage. Linear scaling assumes usage is spread evenly over the month; a peak day exceeds a daily allowance before the monthly average does. The headroom for daily allowances must say so, and should be treated as an upper bound.
- **Service versus billing-account scope:** S14 states that free limits are calculated per billing account (some per project) and, for some products, combined across eligible regions. A headroom figure assumes this project is the only usage on the billing account and runs in an eligible region. Other projects on the same account consume the same allowance.
- **Eligibility:** the account must be eligible for the Free Tier and the region must qualify (S14). Allowances can change with notice.
- **Merged lines:** lines with the same pricing key are merged before allowances apply (`calculate_costs`), so headroom is per merged line.
- **Text allowances** (status `unknown_allowance`) have no headroom.
- **Not valid for every workload:** the figure inherits every assumption of the usage model (linear scaling, even spread, no caching, the assumed per-user quantity). It is an estimate of when charges may start, not a guarantee of free hosting.

**Presentation rule:** never state "free up to N users" without the scope and the assumptions; never promise permanently free hosting.

### 5.5 Scenarios and sensitivity (Initiative 3) — P1

**Classification:** API change.

**Evidence:** S3 sets Low, Mid and High per line from fixed rules per provenance tag; S10 recommends exploring scenarios.

**[Recommendation]**

- Scenarios are ranges of plausible inputs, not statistics. They must be labelled as "Low / Expected / High usage scenarios", never as probabilities or confidence intervals. No statement such as "90% likely" is allowed.
- Rules must be documented in one place, versioned, reproducible (same input, same output) and appropriate to the workload type. Examples of workload types to define: always-on API, campus or business-hours app, event-driven batch, content-heavy site.
- Spec2Cloud defines its own multipliers per tag and workload type, with the reasoning written down. AWS's numerical defaults are evidence of the approach, not values to copy.
- Stated quantities have no range (Low = Expected = High). Assumed quantities get the documented band. Unknown lines stay unknown in every scenario.
- Python prices each scenario with the same engine and returns all three. The frontend displays them and computes nothing.
- No scenario applies an unstated saving (S3).
- The existing users control remains the primary "what if" interaction; scenarios widen each users value into a range.

**Risks:** bands look authoritative; mitigated by wording and by showing which assumed inputs drive the range.

### 5.6 Unit economics (Initiative 5) — P1

**Classification:** API change (small).

**Evidence:** S12 lists per-user and per-transaction metrics and recommends trends.

**[Recommendation]**

- **Known cost per user** = known monthly net cost ÷ users, computed in Python. It is labelled "known cost per user (priced lines only)" whenever any line is unknown.
- **Actual total cost per user** is shown only when no line is unknown and no line is `unknown_allowance`. Until then it is not shown at all.
- **Free allowances:** while lines are within their allowance, the per-user figure is low or zero and rises as allowances are exhausted. A per-user figure at one users value must not be extrapolated linearly; show it at a few fixed users values from the API instead.
- **Precision:** round for display (PKR whole rupees, as today). For very small values, show a plain "below one rupee per user" rather than many decimals.
- Show only metrics the inputs support: cost per user (users is an input). Cost per request or per transaction only when the user states requests or transactions.
- Growth view: known monthly cost at fixed users values (for example the slider's tick values), each from a Python repricing, never interpolated in the frontend.

### 5.7 Network cost intelligence (Initiative 4) — P2 simple, P3 full

**Classification:** simple version Feasible now plus pricing data; full version Redesign.

**[Recommendation]**

- **Simple (P2):** an internet egress usage line per service that serves users (GB per month for the baseline users), with its outbound allowance from `pricing.json` and a verified price only if one is confirmed for the region and tier. Gemini proposes the quantity; it is tagged "assumed".
- **Full (P3):** flows between components, regions and zones, network tiers, NAT and load balancers. Rare for student projects and data-heavy; defer.
- Data transfer must come from a single source per flow so it is never counted twice (S2).

**Gap:** the network pricing page was not reviewed (section 3.4).

### 5.8 Additional opportunities

| Opportunity | Priority | Classification | Notes |
|---|---|---|---|
| Deployment-readiness checklist | P1 | Feasible now (notes) or API change (structured) | Fixed, sourced guidance attached to components: create a budget and know that alerts-only budgets do not cap spend (S17); keep log retention at the default (S15); check bucket visibility; free tier is per billing account (S14). Text only, no numbers invented |
| AI-feature cost lines | P2 | API change plus pricing data | For apps that call Gemini or other AI APIs: ask calls per user and call shape in words (S4 approach), convert with Spec2Cloud's own documented scale, price from verified token rates (S19 shows tiers and billed thinking tokens) |
| Firebase plan awareness (Spark vs Blaze) | P2 | Pricing data plus rules | Firebase is a common student stack; Hosting is unpriced today (S16) |
| Architecture comparison | P2 | API change | Gemini proposes an alternative design; Python prices both with the same users value. Costs an extra Gemini call against the per-minute limit |
| Clarifying questions | P2 | Redesign (request flow becomes a short conversation) | Ranked, capped questions; contradictions first (S1, S3). Must keep the one-click demo path |
| Per-service subtotals (C3) | P2 | API change | Already a deferred backend proposal; supported by S6's grouping |
| Cost-driver explanations | P2 | Feasible now | Python-generated sentences: quantity × unit, minus allowance, status |
| Carbon-aware region note | P3 | Feasible with data | Google publishes CFE% per region (S20), but the data "has not been assured" and free tiers are US-only. Dataset licence not checked |
| Urdu explanations | P3 | Frontend | Already listed as a future item in the React spec |

---

## 6. Workload estimation method

**Evidence:** S3 converts user statements into monthly amounts with explicit duty cycles and documented conventions.

**What is useful for the target audience** [Recommendation]:

| Metric | Use? | Reason |
|---|---|---|
| Monthly users | Keep (existing input) | Students can guess it; drives everything |
| Daily active share or sessions per user per day | Consider (P1, stated input) | Turns users into requests more honestly than linear guesses |
| Peak versus average | Explain only | Matters for daily allowances; students rarely know peak rates |
| Requests per second | No | Too technical for the audience |
| Storage per user and growth per month | Consider (P2) | Storage accumulates; month-one figures understate later months |
| Retention periods | Explain in readiness checklist | Logs and backups grow with retention |
| Cache hit rate | No input; never assumed as a saving | Avoids unstated savings |
| Concurrency, utilisation, duty cycle | Internal rule values only | Documented per workload type, not asked |
| AI calls per user and call shape | P2, only for apps with AI features | Dominant cost when present (S4) |

**Conventions to document** [Recommendation]: days per month (today 30), the meaning of "monthly users", how daily quotas are compared, and binary versus decimal data units where a price page defines them.

---

## 7. Proposed technical architecture

### 7.1 Gemini versus Python responsibilities

| Responsibility | Gemini | Python | Frontend |
|---|---|---|---|
| Interpret the description into components and services | Yes | Validates schema and keys | Displays |
| Propose usage quantities and their reasoning | Yes | Validates bounds, units, periods | Displays |
| Propose a provenance tag and anchor quote | Proposes | Validates and may downgrade | Displays |
| Decide which companion charges apply | No | Rule table | Displays |
| Prices, allowances, conversions, totals | Never | Yes, from `pricing.json` | Never |
| Scenario ranges | Never | Yes, from documented rules | Displays |
| Per-user metrics and headroom | Never | Yes | Displays |
| Risks and explanations in plain words | Yes | Validates length and safety | Displays as text |
| Exchange rate | Never | Yes (`fx.py`) | Displays label |

### 7.2 Data model direction

Provider-neutral concepts in code; GCP data in data files [Recommendation]:

- **Pricing item** (exists): unit, unit size, period, price or null, allowance or null or text, plus (proposed) allowance scope (project, billing account), eligible regions, tier notes.
- **Usage line** (exists): service, pricing key, baseline quantity, period, unit, assumption; plus (proposed, optional) provenance tag, anchor quote, low and high quantity.
- **Companion rule** (new): trigger, companion, origin, condition, explanation key.
- **Scenario rule set** (new): workload type, per-tag multipliers, version, written rationale.
- **Line result** (exists): plus (proposed, optional) headroom users and the scope it assumes.
- **Summary** (exists): plus (proposed, optional) known cost per user, scenario totals, companion items.

All proposed fields are optional with defaults, so existing clients, golden outputs and contract tests keep working until a change is approved.

---

## 8. API evolution

[Recommendation]

- Additive changes only: new optional response fields; new request fields only when they are user-stated inputs (never prices, rates, totals, models or keys).
- Each change requires: approval, a spec, updated backend schemas, regenerated OpenAPI snapshot and contract fixtures, frontend types and guards, and golden regeneration where cost output changes.
- Existing endpoints keep their behaviour. A new endpoint is preferred over changing semantics of an existing one (for example scenario pricing).
- The frontend keeps computing nothing authoritative.
- Streamlit keeps working; new fields may be shown there later but are not required.

---

## 9. Priorities

Scores are judgements from 1 (low) to 5 (high). For complexity, 5 means simplest.

| Proposal | User value | Differentiation | Feasibility | Complexity | Data availability | Accuracy impact | FYP relevance | Priority |
|---|---|---|---|---|---|---|---|---|
| Verified pricing coverage | 5 | 3 | 5 | 4 | 3 | 5 | 5 | **P0** |
| Validated assumption provenance | 4 | 4 | 4 | 3 | 5 | 4 | 4 | **P0/P1** |
| Free-tier headroom | 5 | 5 | 5 | 4 | 4 | 3 | 5 | **P1** |
| Unit economics (known cost per user) | 4 | 3 | 5 | 5 | 5 | 2 | 4 | **P1** |
| Deterministic hidden-cost rules | 5 | 5 | 4 | 3 | 3 | 4 | 5 | **P1** |
| Deployment-readiness checklist | 4 | 4 | 5 | 5 | 5 | 2 | 5 | **P1** |
| Scenario ranges | 4 | 4 | 4 | 3 | 4 | 4 | 3 | **P1** |
| Simple egress line | 3 | 3 | 4 | 4 | 2 | 3 | 3 | **P2** |
| AI-feature cost lines | 4 | 4 | 3 | 3 | 3 | 3 | 4 | **P2** |
| Firebase plan awareness | 4 | 3 | 4 | 3 | 3 | 3 | 4 | **P2** |
| Architecture comparison | 4 | 4 | 3 | 2 | 3 | 2 | 4 | **P2** |
| Clarifying questions | 3 | 3 | 3 | 2 | 5 | 4 | 2 | **P2** |
| Per-service subtotals (C3) | 3 | 2 | 4 | 4 | 5 | 1 | 3 | **P2** |
| Cost-driver explanations | 3 | 3 | 5 | 4 | 5 | 1 | 4 | **P2** |
| Full network model | 2 | 3 | 2 | 1 | 2 | 3 | 1 | **P3** |
| Carbon region note | 2 | 3 | 4 | 4 | 3 | 1 | 2 | **P3** |

**Reasoning** [Interpretation]: P0 items raise the accuracy of every existing and future figure. P1 items reuse the current engine and inputs and answer the questions students ask ("when do I start paying", "what did you assume", "what will surprise me"). P2 items need new data or a new interaction. P3 items serve few users or rest on weak data.

### 9.1 Evaluation of the five original initiatives

| Initiative | Useful? | Industry practice | Technical requirements | Complexity | Data requirements | Main risks | Verdict |
|---|---|---|---|---|---|---|---|
| 1. Hidden Cost Intelligence | Yes; core differentiator | Companion tables (S2); baseline vs usage costs (S5) | Rule table in core; companion lines in the response | Medium | Verified prices for companion items | False positives; more unknown lines | Implement later, P1, after pricing and provenance |
| 2. Assumption Intelligence | Yes | Source tags, weakest-input rule (S3) | Optional usage-line fields; Python validation | Low to medium | None new | Over-claimed "stated" values; Gemini schema size limits (`schemas.py` comment) | Implement later, P0/P1 |
| 3. Scenario Engine | Yes, with documented rules | Low/Mid/High (S3); scenarios (S10) | Scenario rules, three pricings, new response or endpoint | Medium | Depends on 2 | Ranges read as statistics | Implement later, P1 |
| 4. Network Cost Intelligence | Partly | Single-source data transfer (S2) | Simple: one usage line. Full: flow model | Simple low; full high | Verified egress prices (not yet reviewed) | Overmodelling | Simple P2; full deferred (P3) |
| 5. Unit Economics | Yes | Unit metrics and trends (S12) | One optional summary field; fixed users series | Low | None new | Misleading while lines are unknown | Implement later, P1 |

---

## 10. Future phases (after Task 17)

None of these phases is scheduled or approved. Each needs its own spec.

| Phase | Content | Depends on |
|---|---|---|
| A. Pricing foundation | Verify prices for preset and common keys; numeric allowances with scope; document month and unit conventions; resolve the inconsistencies in 2.3 | Approval; golden regeneration policy |
| B. Honest inputs | Validated provenance tags; optional stated inputs (for example sessions per user) | A (partly) |
| C. Student insights | Free-tier headroom; known cost per user and growth series; readiness checklist; cost-driver explanations | A, B |
| D. Hidden costs | Companion rule table; simple egress line; Firebase plan rules | A |
| E. Ranges and comparison | Scenario rules and pricing; architecture comparison | B, D |
| F. Optional | AI-feature cost lines, clarifying questions, carbon note, Urdu text, full network model | Earlier phases and data availability |

---

## 11. Rejected ideas

| Idea | Reason |
|---|---|
| Live billing integration, anomaly detection | Needs actual bills; "live billing" is on the product's Never list |
| Kubernetes cost allocation (OpenCost, Kubecost style) | Post-deployment and Kubernetes-focused; wrong audience and stage |
| IaC or Terraform parsing (Infracost style) | Terraform is on the product's Never list; users have no IaC before building |
| Reserved capacity and commitment modelling | Not relevant to small student projects |
| FOCUS ingestion | Needs billing exports |
| Default usage values that make unknown usage cost something | Conflicts with "never invent; unknown is not zero" |
| Multi-cloud pricing | Approved decision: GCP-only data and services |
| Forecasting language and probability statements | No history exists; ranges are not statistics |

---

## 12. Risks and open questions

**Risks** [Interpretation]:

- **Stale data:** prices and allowances change; Google can change free limits with notice (S14). Mitigation: per-service dates, "price checked <date>" wording, periodic review.
- **False precision:** ranges, per-user figures and headroom can look exact. Mitigation: wording rules, rounding, assumptions shown next to figures.
- **Model over-reach:** Gemini may imply prices or certainty in free text. Mitigation: prompt rules, validation, and showing Python figures only.
- **Golden churn:** every pricing or rule change alters golden outputs; regeneration must stay deliberate and reviewed.
- **Quota pressure:** extra Gemini calls (comparison, questions) compete with the per-minute limits.
- **Scope creep:** the roadmap is broad; Tasks 11 to 17 stay first.

**Open questions:**

1. Which month convention should be used everywhere: 30 days (current) or 730 hours and 30.4 days?
2. Should regions other than the US free regions be priced, given that Pakistani users may choose nearer regions?
3. Does the cost engine need tiered pricing support before more items are verified?
4. Which structured inputs (beyond users) are worth asking a student for?
5. Should the 12 versus 15 Mermaid node limit and the users step mismatch be resolved before roadmap work?
6. Is the carbon dataset's licence compatible with showing it in the app?

**Research limitations:**

- Partly reviewed: Azure pricing calculator documentation (S7, first part only); Google Cloud Pricing Calculator (S8, one sentence); FinOps capability pages (S10 to S12, first part of each); FOCUS (S13, landing page only); OpenCost (S9, overview only).
- Not reviewed: Kubecost documentation (HTTP 403 at https://www.ibm.com/docs/en/kubecost/self-hosted/3.x); Google Cloud network pricing (https://cloud.google.com/vpc/network-pricing, too large to review); the AWS skill's `references/cloudwatch-questions.md` and its Python scripts.
- Many product pages show no update date; they are recorded as accessed on 2026-12-02.
- No tool's real-world accuracy was measured.

---

## 13. References

All accessed 2026-12-02. "Partly" means only part of the page was reviewed.

| ID | Title | Organisation | URL | Date shown | Licence or note |
|---|---|---|---|---|---|
| S1 | estimating-aws-workload-costs: SKILL.md | Amazon Web Services | https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/specialized-skills/aws-billing-and-cost-management-skills/estimating-aws-workload-costs/SKILL.md | Added in commit `aad38c7`, 2026-11-27 | Apache-2.0 (S22); ideas only, no copying |
| S2 | Secondary costs (reference) | Amazon Web Services | https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/specialized-skills/aws-billing-and-cost-management-skills/estimating-aws-workload-costs/references/secondary-costs.md | same commit | Apache-2.0 |
| S3 | Usage interpretation playbook (reference) | Amazon Web Services | https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/specialized-skills/aws-billing-and-cost-management-skills/estimating-aws-workload-costs/references/usage-interpretation.md | same commit | Apache-2.0 |
| S4 | GenAI must-ask floor (reference) | Amazon Web Services | https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/specialized-skills/aws-billing-and-cost-management-skills/estimating-aws-workload-costs/references/genai-must-ask.md | same commit | Apache-2.0 |
| S5 | Usage costs | Infracost | https://www.infracost.io/docs/features/usage_based_resources/ | not shown | Infracost repository is Apache-2.0: https://github.com/infracost/infracost |
| S6 | What is AWS Pricing Calculator? | Amazon Web Services | https://docs.aws.amazon.com/pricing-calculator/latest/userguide/what-is-pricing-calculator.html | not shown | — |
| S7 | Estimate costs with the Azure pricing calculator | Microsoft | https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/pricing-calculator | 2025-07-21 (article date); page metadata shows an update on 2025-12-10 | Partly |
| S8 | Google Cloud Pricing Calculator | Google | https://cloud.google.com/products/calculator | not shown | Partly (one sentence) |
| S9 | OpenCost overview | OpenCost project | https://opencost.io/docs/ | not shown | Partly |
| S10 | Planning & Estimating capability | FinOps Foundation | https://www.finops.org/framework/capabilities/planning-estimating/ | not shown | Partly |
| S11 | Forecasting capability | FinOps Foundation | https://www.finops.org/framework/capabilities/forecasting/ | not shown | Partly |
| S12 | Unit Economics capability | FinOps Foundation | https://www.finops.org/framework/capabilities/unit-economics/ | not shown | Partly |
| S13 | FOCUS: FinOps Open Cost & Usage Specification | FinOps Foundation | https://focus.finops.org/ | not shown | Partly |
| S14 | Free cloud features and trial offer (Free Tier) | Google | https://docs.cloud.google.com/free/docs/free-cloud-features | not shown | — |
| S15 | Google Cloud Observability pricing | Google | https://cloud.google.com/stackdriver/pricing | not shown | — |
| S16 | Firebase pricing plans | Google | https://firebase.google.com/pricing | not shown | — |
| S17 | Create, edit, or delete budgets and budget alerts | Google | https://docs.cloud.google.com/billing/docs/how-to/budgets | not shown | Partly |
| S18 | Get Google Cloud pricing information (Pricing API) | Google | https://docs.cloud.google.com/billing/docs/how-to/get-pricing-information-api | not shown | Preview feature; partly |
| S19 | Gemini Developer API pricing | Google | https://aistudio.google.com/docs/pricing | not shown | Reached by redirect from https://ai.google.dev/gemini-api/docs/pricing; partly |
| S20 | Carbon free energy for Google Cloud regions | Google | https://cloud.google.com/sustainability/region-carbon | 2024 data | Data "has not been assured"; dataset licence not checked |
| S21 | Cloud Carbon Footprint methodology | Cloud Carbon Footprint project | https://www.cloudcarbonfootprint.org/docs/methodology/ | not shown | Partly |
| S22 | Agent Toolkit for AWS (repository and licence) | Amazon Web Services | https://github.com/aws/agent-toolkit-for-aws | not shown | Apache-2.0 |

**Not reviewed (listed for completeness, not cited as evidence):**

- Kubecost self-hosted documentation (IBM): https://www.ibm.com/docs/en/kubecost/self-hosted/3.x — HTTP 403.
- Google Cloud network pricing: https://cloud.google.com/vpc/network-pricing — fetched, too large to review.
