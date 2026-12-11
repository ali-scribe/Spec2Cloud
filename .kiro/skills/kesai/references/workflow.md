<!-- Generated from packages/core/src/design-playbook.ts by `bun --filter @cc/design-tool skill:build`. Do not edit by hand. -->

# The Kesai design workflow

The full loop `get_design_playbook` returns over MCP, step by step. Tool names refer to the Kesai MCP server (`https://mcp.kesai.dev/mcp`).

## 1. Brief

- Who uses it, the one job they come to do, how often (daily tool vs one visit), and the mode: `platform` (in-product UI people work in) or `website` (pages that explain and convince).
- Name what this product does that a generic version would not (a domain object, verb, shortcut or piece of evidence). That is where distinctiveness comes from, not decoration.
- Set dials & aggressiveness (`subtle`|`bold`|`overhaul`). On existing UI, capture BEFORE and write a keep-list vs replace-list (`specs.protectedBrand` protects brand palette/imagery/radius).

**Output:** 4–6 lines: user, job, frequency, mode, the distinctive thing, dials with reasons.

## 2. References

- Call `find_references` with the query below (add `theme` if the brief fixes one). Open each `imageUrl`, read its `whyItWorks`, and pick 2–3 that differ from each other. For each, write one mechanism to carry over (not a skin) and one thing to leave out.
- Only if it returns no references (its `note` says so): `get_site()` to list real product teardowns, `get_site({ slug })` for the closest, and `find_components_like({ type })` for where real products use each part.
- Study, don't copy: never ship their screenshots, logos, copy or brand colours. Your brief decides what fits.

**Output:** References used as `site/screen` (as returned) with carry-over and leave-out for each.

## 3. Character

- Decide ONE thing this screen does that a generic version would not, from the work itself or a reference's mechanism, never decoration, and inside the structure people expect (the pattern's Keep line: pricing keeps plan columns, a table keeps rows, settings keeps nav and sections, onboarding keeps steps): the key figure as the panel (one number far larger than the rest); one jump in scale; the action exactly where the need shows (re-assign beside the overloaded person); a list sorted by what needs attention; one confident colour that means something here.
- Record it as `specs.character` `{ decision, reason, hero?, accent? }` (`hero`: text of the figure that should be the largest type; `accent`: its #hex). check_design warns when it doesn't show.
- Avoid both the warm-serif tasteful default AND the monochrome brutalist default (white/ink/1-accent/giant-number/2px/hairlines); fit the audience (B2B vs SMB vs consumer).

**Output:** One decision with its reason, as specs.character.

## 4. Shape

- A user's `direction` decides; else derive ONE shape from the product's character and a named reference, not density (kesai.dev is dense and round): very rounded, sharp (0–2px) or a crisp middle, recognisable at normal size. Avoid both safe defaults (4–6px or square on everything); never mix two. Record `specs.shape` `{ style, radii?, from, reason }`.

**Output:** One shape style and its source, as specs.shape.

## 5. Composition and identity

- Arrange the screen and each component the way a reference does (what leads, grouping, actions beside their object). The job's surface leads; break the default skeleton (title + filters, KPI row, table left, chart right) and default card anatomy (label, number, delta pill, button far right) in at least one major placement. Record 2–3 decisions in `specs.composition` `[{ decision, from }]`.
- Do less: cut what doesn't serve the job (explainers under headings, repeated deltas, demo/state switchers in the product's controls); let spacing and empty space group things, not more cards.
- Entities get distinct marks: varied monograms for (fictional) companies, inline-SVG icons for channels, avatars for people, the product's logo and favicon. Inline SVG or data URIs; never a real brand as your customer.

**Output:** 2–3 placement decisions with their references, as specs.composition.

## 6. Commit to specs

- Write the spec before code, starting from your main reference's measured `specs`: type sizes (usually 4–6), spacing steps, radius (from the Shape step), accent count (usually 1, plus status colours), fonts, density, and a component per part (each reference lists matched installable components).
- Each value gets a reason tied to the brief or a reference ('14px body: dense daily table, matches <reference>'). 'Library default' is not a reason; 'the default fits because…' is.
- Include `specs.character`, `shape`, `composition`, and `protectedBrand`. On `bold`/`overhaul` redesigns, show 2–3 named directions for user sign-off (`approvedBy: 'user'`) before coding.

**Output:** A spec block with a reason per value.

## 7. Build with real components

- Use strong project primitives first, and actively replace clunky hand-rolled blocks or generic default cards with measured catalog components: `find_components_like` (what real products use), `compare_components` (measured size, primitives, licence), `search_components`; then `get_component_source` and keep the credit header.
- A pattern that appears on two sibling screens is one shared component, not two hand-made copies.

**Output:** Component per part, with why.

## 8. Composition before polish

- Budget the width first (navigation, working area, panels), then groups, then type roles. Put the main job in the first viewport at rest; summaries must not push the work below the fold.
- Use realistic content (long names, real numbers, many rows). Balanced demo data hides layout failures.
- Fix grouping and priority before touching borders, shadows or motion.

**Output:** A rendered screen with real content.

## 9. All states

- Render empty, loading, error and long-content states (plus no-access, partial and stale where they exist). Empty is not 'icon in a circle + No data': it keeps the populated layout's height and offers one clear action.
- The user's own actions update immediately; spinners only for unknown-duration remote work.

**Output:** Each state rendered once.

## 10. Screenshot at real size

- Desktop 1440×900, tablet 820×1180 and phone 390×844; light and dark if the product ships both. Look at the whole screen, then neighbours, then details at 100%.
- Cover every page and state you changed, not just the first one. Text must not shrink to fit: reflow instead.

**Output:** Screenshots per viewport × theme × changed screen.

## 11. Measure: check_design

- Run the audit script on each rendered viewport/theme (`auditUrl` or `section: 'audit'`) and pass `audits`, `aggressiveness`, `pattern`, `mode`, `dials`, `references`, `specs`, `states`, `decisions` and `console` to `check_design`.
- Run at scroll top once settled (fonts/images loaded). It catches hidden overlaps, colliding cards, clipped/truncated text, chart label spills, uncued horizontal scroll, broken/stretched images and failed requests, naming CSS path + rect.
- No browser? Pass `selfReport` (scored at lower confidence).

**Output:** check_design verdict and findings.

## 12. Fix and re-check

- Fix failures and non-excepted warnings in order (task/structure before polish); never stop on `0 fail, N warn` at `bold`/`overhaul`. Re-render, re-audit, re-check until clean, then run the self-check.
- A check you deliberately keep needs an exception with a reason (`exceptions: ['card-row: KPI row is the job of this screen']`).

**Output:** Verdict `pass`, or exceptions with reasons.

## 13. Report

- References used and what each changed. Your three most visible decisions as 'decision → mechanism → what the user gets'. Check results, exceptions, and what you could not verify (states, viewports, motion, real data).

**Output:** A short report the user can review.
