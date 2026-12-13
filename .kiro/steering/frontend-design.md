---
inclusion: fileMatch
fileMatchPattern: "frontend/**"
---
# Frontend design: Spec2Cloud web app (React)

**The Estimate** (`docs/design/DESIGN-SYSTEM.md` §20): the report reads like a printed quotation. One dominant PKR figure, ruled rows and whitespace instead of bordered boxes, every interaction explaining something (what a part is, what it costs, what changes with more users, what can go wrong). It builds on the Precision Engineering tokens below. Every number shown comes from the API (`/api/*`). The web app never invents prices, quotas, rates or statistics, and never shows placeholder numbers.

**Known cost only is a first-class state.** A result is partial whenever any usage item lacks a verified price. The Cost hero states what the figure covers and what it leaves out in the same view. Unknown is a word in the amount column, on a dashed rule, and never looks like zero.

## Themes
Light and dark palettes from `docs/design/DESIGN-SYSTEM.md` section 10. The React tokens in `frontend/src/styles/index.css` (checked by `tokens.test.ts`) are the authority for the React frontend. The Streamlit appearance (`design.md`, `.streamlit/config.toml`) stays unchanged. Theme follows `prefers-color-scheme`, with a header toggle. The toggle choice is the only value the app stores.

| Token | Dark | Light |
|---|---|---|
| page | `#121513` | `#f4f5f2` |
| surface (sheets, panels) | `#191d1a` | `#ffffff` |
| surface-2 (input panel, table header, title block) | `#222723` | `#e9ebe6` |
| hover | `#202521` | `#eef0ec` |
| selected (always with a 2 px ink rule) | `#1e2a3c` | `#e3ebf6` |
| rule (decorative only) | `#39403a` | `#c9cdc4` |
| control (control boundaries) | `#76807a` | `#6b7268` |
| text | `#e3e7e1` | `#1a1e1a` |
| text-2 (secondary) | `#aab3a8` | `#4a5148` |
| ink (actions, links, focus, selection) | `#8db4ff` | `#1f4e8c` |
| ink-hover | `#a9c6ff` | `#183f73` |
| on-ink (text on ink) | `#121513` | `#ffffff` |
| danger (HIGH risk, errors) | `#ff9f94` | `#b3261e` |
| warn (unknown, partial, fallback rate) | `#f0b74a` | `#7a4f00` |
| free (within free allowance) | `#7fc98a` | `#2b6436` |
| disabled | `#7f8780` | `#7d847b` |
| category compute / database / storage | `#9fb8e6` / `#c9a8ff` / `#e8b65e` | `#2f5d9e` / `#6b3fa0` / `#7a5200` |
| category networking / security / other | `#6fd3c6` / `#ff9dbb` / `#aab3a8` | `#17665f` / `#9b2c4f` / `#555c54` |

`focus` = `ink`. Chart tokens: `chart-known` = `ink`, `chart-free` = `free`, `chart-unknown` = `warn`, `chart-baseline` = `text`.

- Fonts: system sans and monospace stacks everywhere, except one approved display family:
  - **Estimate Serif**, a renamed subset of Source Serif 4 (Adobe, SIL OFL 1.1; renamed because "Source" is a Reserved Font Name), only for the PKR figure and chapter titles. The font's family name must never contain the word "Source" (Reserved Font Name); the credit to Source Serif 4 lives in `THIRD_PARTY_NOTICES.md` only;
  - **status:** see `tech-stack.md`, Approved assets. The file is `/fonts/estimate-serif-600-latin.woff2` (added by the redesign-type-and-brand spec), the licence is `/fonts/OFL.txt` and the credit is in `THIRD_PARTY_NOTICES.md`;
  - self-hosted from the app's own origin as one subsetted WOFF2 file, never from a CDN or any other origin;
  - the subset keeps the OpenType features `tnum` and `lnum` (tabular lining figures);
  - measured in a scratch folder outside the repository at 60 kB or less before it is added;
  - fallback stack `"Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`, so the offline demo still works without it;
  - loading:
    - `font-display: optional`. The browser uses the font only if it arrives within about 100 ms; otherwise the fallback stays for that page view. So the PKR figure never changes face while it is being read;
    - exactly one `<link rel="preload" as="font" type="font/woff2" crossorigin>` in `index.html`, for the one file;
    - a metric-tuned fallback face, `"Estimate Serif Fallback"`, declared with `local()` sources only and `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` computed from the real font. The PKR figure then keeps its box size whether or not the font loads.
  Monospace is for numbers, units, pricing keys and "Fix:" lines.
- 2 px controls, 4 px panels, flat surfaces, `shadow-float` only on floating layers (tooltip, popover, drawer, dialog). A 4 px spacing grid. No gradients, glow or glass.
- Motion bands: micro-interactions 100–180 ms, functional transitions 180–300 ms, expressive transitions about 300–500 ms per element, one-shot and used selectively (the landing hero drawing, the explorer edge marker, the first-result title-block rule and the landing-to-planner transition). No purposeless motion: nothing loops after it settles, except an indeterminate progress indicator while a request runs. Money never animates through values the API did not send. With `prefers-reduced-motion` every duration is 0 and all functionality stays available.
- Borders: `rule` is only for subtle decorative separation (sheets, dividers) and is below 3:1 by design. Interactive control boundaries (inputs, slider track, toggles) use `control`, which is at least 3:1 on page, surface and surface-2 in both themes. `selected` is below 3:1 against `surface`, so a selected item always adds a 2 px `ink` rule or outline.
- Colour semantics: amber (`warn`) for partial or unknown values and warnings, danger for HIGH risk and errors, ink (drafting blue) for actions, links, focus and selection, green (`free`) for within-free-allowance lines, and category colours only on markers. Every coloured element also carries a word or sign.

## Layout
- Landing (`/`): the product name, the value proposition and "Start planning", next to a **blank quotation**: the quotation's field names and ruled rows with dashes in every amount. It fills with a real labelled sample (`/api/presets`, then `POST /api/audits {preset}`) **only after user interaction**.
  - The dashes are hidden from assistive technology (`aria-hidden="true"`). While the quotation is blank, one line exposed to assistive technology reads "No sample loaded yet".
  - Then "How it is made" and "What you get, and the honest limits".
  - No price, quota, rate or statistic anywhere on `/` except inside the filled, labelled sample, which always shows 'Illustrative sample, not Gemini output'. The product name and the footer's price-list date from `/api/health` are the only other digits.
- Planner (`/plan`): from 1024 px, an input panel (360 px) beside the results; stacked below that width. Content width is capped at 1440 px.
- Report: one route holds four **chapters**, in this order, after the header (project name, attribution, notices):
  1. **Cost**: S-01 Summary (the statement-style hero) and S-02 Line items at full width;
  2. **Architecture**: S-03;
  3. **Free path**: S-04;
  4. **Risks and assumptions**: S-05 Watch out for and S-06 Easy to miss.

  The six sheets stay as sub-sections with their ids and headings.
- Chapter bar: a sticky **status strip** at every width, listing the four chapters, each with its status word, and marking the current one with `aria-current` and a 2 px `ink` rule. It is in-page navigation (`<nav>` with links), not a tablist: every chapter stays rendered, for print and shared selection. **It never writes the URL hash**, which is reserved for `#select=`.
  - **Status words come from API fields only, with no browser-side arithmetic.** Each is an API value shown as sent, or the length of an API list:
    - Cost: `costs.coverage.priced_services` "of" `costs.coverage.total_services` "services priced", plus "partial" when `costs.summary.has_unknown` is true;
    - Architecture: "diagram simplified for safety" when `diagram.valid` is false or a `notices` entry reports a replaced diagram, otherwise the number of entries in `audit.components`;
    - Free path: the number of entries in `audit.free_tier_path`;
    - Risks and assumptions: the `highest_severity` value (`"High"`, `"Medium"` or `"Low"`), shown as its severity word under the existing wording rule (HIGH, MEDIUM or LOW).
  - **Before any result exists**, the strip shows the four chapter names as plain text, not links, each with the status "No result yet". No figure, count or severity appears until an API result arrives.
  - **Activating a chapter** moves focus to its heading and scrolls to it. Scrolling is instant under `prefers-reduced-motion`, and smooth only otherwise.
  - **Each chapter section has `scroll-margin-top`** equal to the sticky strip's height, plus any other sticky layer above it, so a focused heading is never hidden behind it (WCAG 2.2 2.4.11 Focus Not Obscured). The height is one CSS custom property, so the margin and the strip cannot drift apart.

## Wording (same rules as Streamlit `app.py`)
- PKR is the primary figure ("Rs. 12,345", half-even rounding). USD is secondary.
- Summary label:
  - "Estimated monthly bill" only when nothing is unknown.
  - Otherwise "Known monthly cost (priced services only)" with "The real total may be higher".
  - At Rs. 0 with unknown lines: "Rs. 0 is the known part only. This does not mean the deployment is free."
- "Partial estimate" notice that names the services with unknown prices.
- Attribution: "Illustrative sample, not Gemini output", or "Generated by <model>" plus " (fallback model)". The model name is never blank.
- Line status in words:
  - "$0.00 (within verified free allowance)"
  - "unknown (billable usage, price not verified)"
  - "unknown (free allowance cannot be applied)"

  A null cost is never shown as 0.
- Delta against the 5,000-user baseline: "+Rs. N vs 5,000-user baseline", taken from two API totals. An increase is never green.
- Severity in words (HIGH, MEDIUM, LOW). Never "free forever", "fully covered" or "Student Grants".

## Diagram
- Render only `diagram.mermaid` from `/api/audits`, either with Mermaid strict (`securityLevel: "strict"`, HTML labels off) or with the strict-grammar Explorer; never as HTML; never a different `securityLevel`. Mermaid is lazy-loaded on first use and never loaded on the landing page.
- `diagram.text` is always available and is the accessible description. If rendering fails, show the text alternative and a short notice. When `diagram.valid` is false, show "Diagram simplified for safety."

## Accessibility
WCAG 2.2 AA in both themes:
- 4.5:1 for text, and 3:1 for large text and UI boundaries;
- visible focus, keyboard operation, a skip link and landmarks;
- one polite live region for loading, updates and errors;
- the users control has a typed-number alternative;
- no serious or critical axe violations.
