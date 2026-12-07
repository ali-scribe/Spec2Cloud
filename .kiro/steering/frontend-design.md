---
inclusion: fileMatch
fileMatchPattern: "frontend/**"
---
# Frontend design: Spec2Cloud web app (React)

Precision Engineering + Interactive Cloud Intelligence (`docs/design/DESIGN-SYSTEM.md`): a technical, trustworthy developer tool with high interaction intensity, where every interaction explains something (what a part is, what it costs, what changes with more users, what can go wrong). The PKR bill and the architecture diagram are the visual focus. Every number shown comes from the API (`/api/*`). The web app never invents prices, quotas, rates or statistics, and never shows placeholder numbers.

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

- Fonts: system sans and monospace stacks only, with no web-font download, so the offline demo works. Monospace is for numbers, units, pricing keys and "Fix:" lines.
- 2 px controls, 4 px panels, flat surfaces, `shadow-float` only on floating layers (tooltip, popover, drawer, dialog). A 4 px spacing grid. No gradients, glow or glass.
- Motion bands: micro-interactions 100–180 ms, functional transitions 180–300 ms, expressive transitions about 300–500 ms per element, one-shot and used selectively (the landing hero drawing, the explorer edge marker, the first-result title-block rule and the landing-to-planner transition). No purposeless motion: nothing loops after it settles, except an indeterminate progress indicator while a request runs. Money never animates through values the API did not send. With `prefers-reduced-motion` every duration is 0 and all functionality stays available.
- Borders: `rule` is only for subtle decorative separation (sheets, dividers) and is below 3:1 by design. Interactive control boundaries (inputs, slider track, toggles) use `control`, which is at least 3:1 on page, surface and surface-2 in both themes. `selected` is below 3:1 against `surface`, so a selected item always adds a 2 px `ink` rule or outline.
- Colour semantics: amber (`warn`) for partial or unknown values and warnings, danger for HIGH risk and errors, ink (drafting blue) for actions, links, focus and selection, green (`free`) for within-free-allowance lines, and category colours only on markers. Every coloured element also carries a word or sign.

## Layout
- Landing (`/`): the product name, the value proposition and "Start planning", then the Sample_Preview (three presets from `/api/presets`, loaded only after user interaction), "How it is made" and "What you get, and the honest limits". No price, quota, rate or statistic anywhere on `/` except inside the labelled Sample_Preview, which always shows 'Illustrative sample, not Gemini output'. The product name and the footer's price-list date from `/api/health` are the only other digits.
- Planner (`/plan`): from 1024 px, an input panel (360 px) beside the results; stacked below that width. Content width is capped at 1440 px.
- Results order:
  1. header (project name, attribution, notices);
  2. cost summary;
  3. cost table at full width;
  4. architecture and components;
  5. free-tier path;
  6. three risks;
  7. hidden cost traps.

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
