# Redesign brainstorm 02: component and animation library audit

Status: audit and brainstorm only, 2026-12-10. Nothing was installed, copied or changed. This builds on `BRAINSTORM-01.md` ("The Estimate": statement-style Cost hero, status-strip chapter bar, blank-quotation landing, one self-hosted serif).

Goal: interaction that feels exceptionally smooth, with no loss of honesty, accessibility or performance.

## 0. Method and sources

- **Kesai MCP, read-only.** Every figure marked "Kesai" comes from these calls:
  - `compare_components`: `tabs`, `tooltip`, `popover`, `dialog`, `slider`, `data-table`;
  - `search_components`: "animated list reorder layout", "animated number counter", "bar chart interactive", "scroll reveal text animation", "auto animate", "scroll spy table of contents", and "table sortable" filtered to the React Aria primitive;
  - `find_components_like`: `tabs`. It returned no product parts yet.
- **Kesai's two size figures:**
  - `sizeKB` is the gzip size of the component's own files;
  - `sizeTotalKB` is the whole measured preview page, which includes React and Kesai's harness. It is *not* the cost the package would add to our bundle.

  Neither number replaces a measurement in our own build (section 0.1).
- **Kesai has no entries for** Motion itself, AutoAnimate, or browser APIs. For those, sizes here are labelled **estimate** and must be measured before any decision.
- **The project's own code, read-only:**
  - `lib/animate.ts`: `play`, `reveal`, `revealChildren`, `flipFrom` (`MAX_FLIP_ITEMS = 15`), `travelAlong`, `useEnterExit`;
  - `lib/motion.ts` (duration and easing tokens);
  - `lib/motion.audit.test.ts`;
  - the 20 primitives in `components/ui/`.

  `flipFrom` already animates `CompositionBar` and `BulletGraph`.
- **Skills:** the Kesai skill's method (brief, references, real components, measured cost). Unslop's "motion only where it explains a change" was applied by hand, credited to Damir Sokolovsky, https://github.com/heydamir/unslop, CC BY 4.0. No skill script was run.

### 0.1 How to measure a candidate properly (outside this repository)

Run this in a scratch folder such as `%TEMP%\s2c-measure\<candidate>`, never in `frontend/`:

1. `npm init -y`. Then install the same React, ReactDOM and Vite versions as `frontend/package.json`, plus the candidate at an exact version.
2. **Baseline entry:** `main.tsx` that renders one `<div>` with React. **Candidate entry:** the same, plus *exactly* the imports we would use. For Motion that means `motion/react` `motion.tr` and `layout`, or `LazyMotion` with `domAnimation`. Importing the whole library would over-count.
3. Run `vite build` for both entries.
4. Gzip every emitted JS chunk with Node's `zlib.gzipSync`, the same method as `src/test/dist.test.ts`. Report the **difference in the entry chunk** and the **lazy chunks** separately.
5. Record the exact version, lockfile hash, the transitive packages (`npm ls --all`), the licence of each, and `npm audit` output. Then delete the folder.

A candidate is never measured inside this repository: that would change `package-lock.json`.

---

## 1. Need: reordering and layout animation for the line-items table

| Candidate | Licence | Size | Pulls in | Keyboard and screen reader | Fit with tokens and `motion.audit.test.ts` | Would replace | Rating |
|---|---|---|---|---|---|---|---|
| **Motion** (`motion`, `layout` prop on `motion.tr`) | MIT | **Estimate**, unverified: a minimal setup (`LazyMotion` plus `domAnimation`) is commonly quoted in the mid-teens of kB gzip; the full `motion` component more. Kesai lists only components built on it, with 129–161 kB *preview* totals that include React | `motion` and its own internal packages | No semantics added. Rows keep their native `<tr>`, `aria-sort` stays on our header. Focus is unaffected | Durations are typed as seconds in props, which breaks the audit rule "no duration number typed into an animation" unless every value comes from `DURATION_MS / 1000`. The audit scans keyframe objects and CSS, so it **cannot see** Motion's `layout` animations: the guard would need a new check. Reduced motion works through `MotionConfig reducedMotion="user"` | Our planned FLIP for rows | **Reject for now.** Section 6 explains why |
| **Kesai: shadcn-space / shadcn-dashboard "Animated List 02"** | MIT | Kesai: 2 kB component (157–161 kB preview) | `motion`, shadcn registry | A list, not a table. Row semantics would be lost | Same issues as Motion | — | **Reject.** Wrong element, and needs a shadcn registry (barred by `RESOURCE-MAP.md`) |
| **Kesai: moumenlab "Drag-to-Reorder List"** | MIT | Kesai: 4 kB | `motion` | Drag reordering is the wrong interaction: our order comes from sort, not the user | — | — | **Reject** |
| **AutoAnimate** (`@formkit/auto-animate`) | MIT | **Estimate**: a few kB gzip. Not in the Kesai catalogue | None | Adds no semantics. Animates **all** children of a parent automatically, including rows added by filtering | Uses WAAPI internally, but its durations and easing are its own: one global option, not our tokens. Not visible to the audit | Our FLIP | **Reject.** It animates enter and exit for every change, including during reprice, which would add motion to figure changes we deliberately crossfade |
| **Kesai: React Aria Components `Table`** | Apache-2.0 | Kesai: **21 kB** component | `react-aria-components` | Excellent: grid keyboard model, sort announcements, tested across screen readers | No animation of its own | Our native `<table>` in `SheetLineItems` | **Reject for this need.** It solves accessibility we already pass (axe, keyboard tests), not reordering. Revisit only if user testing finds table navigation problems |
| **Build ourselves:** a `useFlipList` hook on top of the existing `flipFrom` (WAAPI) | — | **Estimate**: well under 1 kB, added to `lib/animate.ts` | None | Unchanged native table. During reorder the DOM order changes at once, so screen readers and Tab order are correct from the first frame; only the painted position is animated | Uses `DURATION_MS.slow`, `--s2c-ease-standard`, transform only, ≤ 15 items (`MAX_FLIP_ITEMS`); zero under reduced motion through the existing `prefersReducedMotion()`. **Already covered by the audit** | — | **Build ourselves** (recommended) |

## 2. Need: transitions between the four chapters and the status strip

All four chapters stay in the DOM on one route (BRAINSTORM-01 §3). A "chapter transition" is therefore a scroll to the chapter plus a change of the strip's active marker.

| Candidate | Licence | Size | Pulls in | Keyboard and screen reader | Fit | Would replace | Rating |
|---|---|---|---|---|---|---|---|
| Kesai: Watermelon UI "Continuous Tabs" | MIT | Kesai: 2 kB (130 kB preview) | `motion`, shadcn registry | A tab pattern, which is **wrong** for in-page chapters (a tablist hides panels; ours must all render and print) | Motion props | `ChapterStrip` | **Reject** |
| Kesai: Kokonut UI "Swipe Tabs" | MIT | Kesai: 5 kB (154 kB) | `motion` | Same semantic problem; swipe gestures conflict with page scroll | — | — | **Reject** |
| Kesai: Cult UI "Halo tabs", HextaUI Tabs | MIT | Kesai: 8 kB / 7 kB | `@base-ui/react` | Good tablist behaviour, but it is the wrong pattern | — | — | **Reject** |
| Kesai: Astryx (Meta) "TabMenu" | MIT | Kesai: 7 kB | `@astryxdesign/core` (a full design system) | — | Its own tokens | — | **Reject.** A whole second design system |
| **View Transitions API** (same-document, `document.startViewTransition`) | Web platform | 0 kB | None | Neutral. Snapshots are visual only | Already used for landing to planner (`lib/viewTransition.ts`, `--s2c-dur-expressive`). Progressive: no polyfill, plain jump where unsupported | — | **Build ourselves.** Use it for the strip marker only, never for figures |
| **WAAPI underline**: one 2 px `ink` element moved with `transform: translateX()` and `scaleX()` | — | Under 0.5 kB (estimate) | None | `nav` with links and `aria-current`. The live region announces "Cost chapter" once when it changes | Tokens `base`, transform only; audit-compatible | — | **Build ourselves** (recommended) |
| **Smooth scroll**: `scrollIntoView({ behavior })`, with `behavior: "auto"` under reduced motion | — | 0 kB | None | Focus moves to the chapter heading, the same as today's `JumpLink`; the hash stays free for `#select=` | Must honour `prefersReducedMotion()`. Today's jump links use instant scroll | — | **Build ourselves** |

## 3. Need: interactive composition bar and hero figure

Rule: never animate a money value through numbers the API did not send (DESIGN-SYSTEM §4, §9.5, F13 "Not recommended").

| Candidate | Licence | Size | Pulls in | Keyboard and screen reader | Fit | Would replace | Rating |
|---|---|---|---|---|---|---|---|
| Kesai: Magic UI "Number Ticker", Motion Primitives "Animated Number", smoothui "Text Morph" | MIT | Kesai: 1–2 kB (107–155 kB previews) | `motion` | Screen readers may hear intermediate numbers | **Violates the product rule**: shows values the API never sent | `MoneyFigure` crossfade | **Reject** |
| Kesai: MUI X Charts / Chakra charts (Recharts) / Mantine charts | MIT | Kesai: **97 / 128 / 137 kB** | `@mui/material` and Emotion; Recharts; Mantine core | Varying; not our evidence-shape encoding | Their own animation; cannot draw "unknown" as a fixed dashed cell without fighting them | `CompositionBar`, `BulletGraph` | **Reject.** Costs more than our whole entry chunk, and wrong encodings |
| Kesai: bklit "Bar Chart" | MIT | Kesai: 6 kB component, 45 files | `d3-scale`, `d3-shape`, `motion` | Unknown | Motion | — | **Reject** |
| Kesai: Panelo "Balance Chart", keyline "CircleBarChart" | MIT | Kesai: 4 kB / 1 kB | `@ui-sdk/react` / none | Unknown | Purely visual | — | **Reject.** No evidence states; a circular bar invites reading shares (Requirement 1.7) |
| **Build ourselves:** extend `CompositionBar` with fixed-width dashed "not priced" cells, dimension lines (SVG) and selection states. Keep `flipFrom` for rescale and the existing tooltip, "Show in table" and focus model | — | **Estimate**: 1–2 kB on top of today | None | Already tested: segments focusable, arrow keys, `aria-pressed`, tooltip on focus, "Show as table" | `scaleX` from a fixed origin, `DURATION_MS.slow`; audit-compatible | — | **Build ourselves** (recommended) |
| **Hero figure:** crossfade between two API values (DESIGN-SYSTEM §9.5: old fades out 4 px up, new fades in from 4 px below, `base`). Partial state stays static text and shape; it is never animated in or out | — | 0 kB extra (`play`) | None | Live region announces the new value once | Exactly the approved rule | — | **Build ourselves** |

## 4. Need: scroll-linked or reveal effects for an editorial layout

| Candidate | Licence | Size | Pulls in | Keyboard and screen reader | Fit | Rating |
|---|---|---|---|---|---|---|
| Kesai: Magic UI "Text Reveal" (word-by-word opacity tied to scroll) | MIT | Kesai: 2 kB (142 kB) | `motion` | Text below 0.6 opacity while you read it fails the readability rule (audit: "no opacity below 0.6 on content") | **Reject** |
| Kesai: Magic UI "Hyper Text", "Word Rotate"; motion-lexicon "Dither reveal card" | MIT | Kesai: 2–5 kB | `motion` | Scrambled or rotating words: loops and decoration | **Reject** (purposeless motion) |
| Kesai: shadcnblocks "Marquee Button" | **MIT + Commons Clause** | Kesai: 1 kB | none | Loops forever | **Reject**: looping, and the licence restricts redistribution |
| **CSS scroll-driven animations** (`animation-timeline: view()` / `scroll()`) | Web platform | 0 kB | None | Neutral; content is in the DOM and readable before any animation | Progressive enhancement only. **Browser support must be checked** before relying on it; unsupported browsers show the final state. Inside `@media (prefers-reduced-motion: no-preference)` only. The audit scans CSS, so its rules (opacity ≥ 0.6, transforms ≤ 8 px) apply | **Build ourselves**, for one thing: a 2 px reading-progress rule under the chapter strip |
| **IntersectionObserver plus `revealChildren`** (existing, 40 ms stagger, opacity from 0.6, at most 6 items) | — | 0 kB extra | None | Content readable from the first frame | Already tokenised and audited | **Build ourselves**, used once per chapter on first view |

## 5. Need: accessible primitives clearly better than ours

Ours (`components/ui/`, 23 to 159 lines each) pass axe in both themes and have keyboard tests. A library has to be **clearly** better to justify a dependency.

| Our primitive | Best candidate found | Licence and size | What it would genuinely do better | Rating |
|---|---|---|---|---|
| `Slider.tsx` (159 lines, hand-written arrow, Page, Home and End handling, paired number field) | **React Aria Components `Slider`** (`react-aria-components`). Kesai's slider set lists Base UI (`coss`, 9 kB) and Radix (`spectrumui`, 9 kB) versions | Apache-2.0 / MIT. Kesai: 9 kB for the Base UI and Radix demos; RAC slider not measured by Kesai, **estimate** in a similar range | Pointer and touch handling across devices, RTL, and announcement quality that Adobe tests on several screen readers | **Hold.** Ours works and is tested. Measure RAC only if a real screen-reader pass (NVDA, VoiceOver) finds a problem |
| `Popover.tsx` (92 lines) and `Tooltip.tsx` (100 lines) | Kesai popover set: Intent UI (React Aria, 1 kB plus `react-aria-components`, `tailwind-variants`), uiable (Base UI 2 kB), Radix-based kits (3–5 kB) | MIT | Collision-aware positioning (flip and shift near the viewport edge) and top-layer rendering. Ours sit in normal flow. **Whether ours misplace near edges is not verified**; check at 360 px | **Build ourselves first:** the native Popover API (`popover` attribute) gives top layer and light dismiss at 0 kB; CSS anchor positioning later where supported. Adopt a library only if both fall short |
| `Dialog.tsx` / `Drawer.tsx` (77 / 79 lines; `role="dialog"` fallback because jsdom lacks `showModal`) | Kesai dialog set: shadcn (2 kB, registry), Dice UI (Radix, Base UI and `vaul`, 12 kB), Chakra (10 kB) | MIT | Focus trapping and scroll locking under every edge case | **Build ourselves:** use native `<dialog>.showModal()` in the browser (focus trap, `Esc`, top layer for free) and keep the fallback for jsdom only |
| `Tabs.tsx` (81 lines), `SegmentedControl.tsx` (70 lines) | Kesai tabs set (all registry, most need `motion` or Base UI) | MIT | Nothing material; ours follow the WAI-ARIA pattern with roving focus | **Keep ours** |
| Line-items `<table>` | React Aria Components `Table` (Kesai: 21 kB) | Apache-2.0 | Grid navigation with arrow keys between cells | **Keep ours.** Native tables are the most robust for screen readers when cells are not editable |

**Conclusion:** no primitive is clearly better enough to justify a dependency today. The two real upgrades are **platform features**: the native Popover API and native `showModal()`.

## 6. Motion against our own FLIP helper for the line-items table

| | **Adopt Motion** (`layout` on rows) | **Build: `useFlipList` on `flipFrom` (WAAPI)** |
|---|---|---|
| Bundle | **Estimate** in the tens of kB gzip, added to the entry chunk unless it is lazy-loaded with the table. Must be measured (section 0.1) | **Estimate** under 1 kB; `flipFrom` already ships |
| Dependencies | One new package, with its own update cadence and security surface | None |
| What it handles | Layout measurement, interruption, shared-element transitions, springs, exit animations through `AnimatePresence` | First/last measurement and invert/play for ≤ 15 rows; interruption by cancelling the running `Animation` (`cancelAll` exists) |
| Edge cases we have | Table rows are a known weak spot for transform-based layout animation: cells and borders may paint oddly. Motion has workarounds, but they need testing | Same browser limits. Translating a whole `<tr>` works in current browsers, but **must be checked** with sticky headers and the mobile stacked-card layout |
| Tokens | Durations in seconds and easings as arrays or springs: every call must map from `DURATION_MS` and the easing tokens, or the "tokens only" rule breaks | Uses tokens directly |
| Reduced motion | `MotionConfig reducedMotion="user"` | `prefersReducedMotion()` already used everywhere |
| `motion.audit.test.ts` | Blind to Motion's prop-based animation: a new rule needed (allow-listed files, banned `spring` and `repeat`) | Already covered: keyframes only `transform`, durations from tokens, ≤ 8 px rule not relevant because FLIP translations are row-height distances (documented exception, like `HeroIllustration`'s `strokeDashoffset`) |
| Honesty | Neutral; risky if someone later uses it to tween figures | Neutral |
| Testing in jsdom | Motion's layout animations don't run in jsdom; same as ours | `src/test/animations.ts` already records `animate()` calls, so existing patterns apply |
| Effort | Low to start, medium to make audit- and token-compliant | Medium: about one hook and tests, reusing 90% of existing code |
| **Verdict** | Better if the redesign later needs shared-element transitions across several views (for example a component row morphing into its detail panel) | **Better for this need now.** Same visible result for ≤ 15 rows, zero new dependency, already audited |

**Recommendation:** build `useFlipList`. Revisit Motion only if a time-boxed prototype of the FLIP hook (half a day) fails on table rows in Chromium, Firefox and Safari.

**Note on `MAX_FLIP_ITEMS`:** today's limit of 15 matches the API's maximum of 15 usage lines. Because the API never sends more, the cap is never reached.

---

## 7. Proposed dependency policy (draft steering text for review)

> **Dependency adoption gate (frontend)**
>
> A new npm package, copied third-party source, or bundled asset (font, icon set) may be added only after all of these are written down in the task and approved by the maintainer:
>
> 1. **Need.** The user-visible problem, and why the project's own code and the web platform (WAAPI, View Transitions, Popover API, `<dialog>`, CSS scroll-driven animation, IntersectionObserver) cannot solve it within one time-boxed prototype.
> 2. **Licence.** OSI-approved (MIT, Apache-2.0, BSD, ISC) or SIL OFL for fonts. No Commons Clause, no custom licences, no "free for non-commercial" terms. Every transitive package's licence is listed.
> 3. **Measured cost.** Gzip cost of the entry chunk and lazy chunks, measured in a scratch folder outside the repository with the exact imports we would use, as in BRAINSTORM-02 §0.1. Kesai or registry figures are a starting point, not the measurement. The entry chunk may grow by at most 10 kB gzip per adoption unless the maintainer approves more; lazy-loaded code is reported separately.
> 4. **Footprint.** Number of transitive packages, `npm audit` result, maintenance signal (last release, open security advisories), and the pinned version range (`~x.y.z`, as for every other dependency).
> 5. **Accessibility.** Keyboard model and screen-reader behaviour checked against WAI-ARIA, and no regression in the existing axe and keyboard end-to-end tests in both themes.
> 6. **Motion rules.** Any animation it produces uses the `lib/motion.ts` tokens, animates only `opacity` and `transform` (plus documented exceptions), respects `prefers-reduced-motion`, never loops after settling, and never animates a money value through values the API did not send. `motion.audit.test.ts` is extended so the new mechanism is checked, not ignored.
> 7. **Honesty and security.** It renders API text as text, adds no `dangerouslySetInnerHTML` outside `DiagramView.tsx`, makes no network request, stores nothing, and works under `default-src 'self'` (the Task 17.5 CSP).
> 8. **Exit plan.** What would replace it, and which files it touches, so it can be removed in one task.
>
> No registry installer (`npx shadcn …`) and no project initialisation for a registry. Copied source keeps its licence header and is listed in `THIRD_PARTY_NOTICES.md`. `src/test/dist.test.ts` `APPROVED_DEPENDENCIES` and Requirement 1.6 change in the same task as the adoption.

## 8. Shortlist (at most three) and reasoning

1. **Source Serif 4 font files (asset, SIL OFL 1.1). Adopt, subject to BRAINSTORM-01 question 1.** It is the single biggest visual gain for "The Estimate". It adds no JavaScript and no npm package, and works offline and under the CSP. Its size is **not yet measured**; budget one latin-subset variable woff2 and measure per section 0.1.
2. **No animation library. Build `useFlipList`, the chapter-strip underline and the scroll-progress rule on the existing WAAPI helpers.** This is not an adoption but a decision. It gives the smoothness you want at under about 2 kB, inside the existing audit, and leaves Motion as a measured fallback, not a default.
3. **Motion (MIT), conditional, rated "reject for now".** Bring it to the gate only if (a) the FLIP prototype fails on table rows in one of the three engines, or (b) a later design needs shared-element transitions. If it is adopted, lazy-load it with the report route, so the landing entry chunk does not grow.

React Aria Components stays on watch for the slider and table, only if a real screen-reader pass finds gaps. Everything else from the Kesai catalogue is rejected for the reasons in the tables above: Motion-based registry items, chart libraries, number tickers and text effects.

## 9. Steering rules and tests that change if each is approved

| Adoption | Steering and documents | Tests |
|---|---|---|
| **Source Serif 4 font files** | `.kiro/steering/frontend-design.md` ("system sans and monospace stacks only"); `docs/design/DESIGN-SYSTEM.md` §10.2; `RESOURCE-MAP.md` (add the asset); new `THIRD_PARTY_NOTICES.md` (OFL) | `src/styles/tokens.test.ts` line 201 (`not.toMatch(/@font-face/i)`), plus a new token assertion for `--font-display`. Optional: extend `src/test/dist.test.ts` to report font file sizes |
| **Build-ourselves animation** (`useFlipList`, strip underline, scroll-progress rule) | `DESIGN-SYSTEM.md` §9.3 (add "line-items reorder" and "chapter marker" rows); `frontend-design.md` motion bullet (name the new moments if expressive) | `lib/motion.audit.test.ts`: a documented exception for FLIP row translations larger than 8 px, plus a CSS rule check for the scroll-driven progress bar; new Vitest tests for `useFlipList` using `src/test/animations.ts`; `motion.spec.ts` (settles, reduced motion) |
| **Motion** (if ever) | Requirement 1.6 ("no npm dependency beyond `frontend/package.json`"); `.kiro/steering/tech-stack.md` ("Do not add other packages without asking"; frontend stack list); `vibe-rules.md` is satisfied by the approval itself; `DESIGN-SYSTEM.md` §14.2; `react-frontend/design.md` dependency table; `RESOURCE-MAP.md` | `src/test/dist.test.ts` `APPROVED_DEPENDENCIES` (four packages today); `lib/motion.audit.test.ts` (new scan for Motion props: tokenised durations, no `spring` or `repeat: Infinity`); `src/test/security.test.ts` unaffected; bundle report baseline in `tasks.md` |
| **Native Popover API and `showModal()`** (platform upgrade, not a dependency) | `DESIGN-SYSTEM.md` §11 (Popover and Dialog rows already mention them) | `Popover.test.tsx`, `Dialog.test.tsx`, `Drawer.test.tsx`, `OverlayMotion.test.tsx` (jsdom lacks both APIs, so the fallback path stays under test); e2e overlay tests in `results.spec.ts` and `explorer.spec.ts` |
