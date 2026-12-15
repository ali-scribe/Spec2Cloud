# Design Document: redesign-type-and-brand

## Overview

Stage 1 of "The Estimate" adds the display font (Estimate Serif, a renamed subset of Source Serif 4), one type token, a logomark component and a new favicon. It changes no page, no Header, no report component and no backend file. All decisions D1–D5 are in `requirements.md`.

### Key decisions

| # | Decision | Reason |
|---|---|---|
| K1 | Family "Estimate Serif", file `estimate-serif-600-latin.woff2` | The subset is a Modified Version and "Source" is a Reserved Font Name (requirements, Licence findings) |
| K2 | Rename IDs 1, 3, 4, 6, 16, 17; keep 0, 7, 13, 14 | D1 |
| K3 | Style the figure with `[data-figure="pkr"]` in `index.css`, in `@layer base` | D2: no component changes; reaches only S-01's figure |
| K4 | Request weight stays 400 on the figure; the only face is 600 | Font matching picks the 600 face without synthesis, and the Georgia fallback stays at the regular weight the metrics were computed from. Setting `font-weight: 600` would make browsers synthesise bold Georgia for the fallback, which can change advance widths |
| K5 | One new token, `--font-display`; no new size token | Requirement 10; see §5 |
| K6 | New test file `src/test/publicAssets.test.ts` (Node environment) for the font file, licence file and favicon | `public/` files are not module sources; reading them with `node:fs` avoids importing from `public/`, which Vite does not allow |
| K7 | Box size measured by the Maintainer in Chrome DevTools | D3 |
| K8 | `@font-face` keeps a `unicode-range` equal to the subset | The browser uses the face only for characters it has; any other character falls back per glyph |

## Architecture

```
frontend/
  index.html                         + one <link rel="preload" as="font" ...>
  public/
    favicon.svg                      replaced (Logomark, light/dark)
    fonts/
      estimate-serif-600-latin.woff2 new (from the Font_Build)
      OFL.txt                        new (copied from LICENSE.md)
  src/
    styles/index.css                 + @font-face x2, --font-display, [data-figure="pkr"] rule
    styles/tokens.test.ts            family rename in constants and cases; + new cases
    test/security.test.ts            + fontPreloadProblems() and its cases
    test/publicAssets.test.ts        new
    components/layout/Brand.tsx      new (not placed)
    components/layout/Brand.test.tsx new
THIRD_PARTY_NOTICES.md               new
.kiro/steering/frontend-design.md    family names and status line (Proposal_Diff)
.kiro/steering/tech-stack.md         Approved assets row (Proposal_Diff)
docs/design/DESIGN-SYSTEM.md         token row and §20.5 (Proposal_Diff)
docs/design/RESOURCE-MAP.md          asset row (Proposal_Diff)
PROGRESS.md
```

No other file changes. The redesign-foundations spec stays unchanged.

## Components and Interfaces

### 1. Font_Build (Scratch_Folder `%TEMP%\s2c-type-brand`)

1. `python -m venv %TEMP%\s2c-type-brand\venv`; install `fonttools` and `brotli` into it only. Record their versions.
2. Download `https://github.com/adobe-fonts/source-serif/releases/download/4.005R/source-serif-4.005_Desktop.zip` and extract it there.
3. Subset with the recorded command (redesign-foundations design §11), output to the Scratch_Folder:

   ```
   pyftsubset SourceSerif4Display-Semibold.ttf --unicodes="U+0020-007E,U+00A0,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2212" --layout-features="kern,liga,tnum,lnum,pnum,onum" --no-hinting --flavor=woff2 --output-file=subset.woff2
   ```

4. Rename with a scratch script `rename.py` (fontTools `TTFont`), saving with `flavor="woff2"` as `estimate-serif-600-latin.woff2`. Every record of each listed ID is rewritten, on every platform and language present:

   | ID | Before | After |
   |---|---|---|
   | 1 | Source Serif 4 Display Semibold | Estimate Serif Semibold |
   | 3 | 4.005;ADBO;SourceSerif4Display-Semibold;ADOBE | 4.005;S2C;EstimateSerif-Semibold |
   | 4 | Source Serif 4 Display Semibold | Estimate Serif Semibold |
   | 6 | SourceSerif4Display-Semibold | EstimateSerif-Semibold |
   | 16 | Source Serif 4 Display | Estimate Serif |
   | 17 | Semibold | Semibold (written explicitly; the value has no reserved word) |
   | 0, 7, 13, 14 | — | unchanged; the script compares their bytes before and after and exits non-zero if any differs |

   ID 2 ("Regular"), 5, 8, 9 and 11 are left as they are (style, version, manufacturer, designer, vendor URL). They are not font names; keeping 8 and 9 acknowledges the authors. The `OS/2` vendor ID `ADBO` is not a name record and is left unchanged.
5. `verify.py` reads the renamed file and prints: every `name` record (ID, platform, "Source" present yes/no, value); the `GSUB` `FeatureList` tags; `tnum` and `lnum` present; the size in bytes and KiB; the code points against the requested list. It exits non-zero unless `tnum` and `lnum` are present, the size is at most 60,000 bytes, and no record other than IDs 0 and 7 contains "Source".
6. Copy `estimate-serif-600-latin.woff2` to `frontend/public/fonts/`, and `LICENSE.md` byte-for-byte to `frontend/public/fonts/OFL.txt`. Git stores text with LF (`* text=auto`); the content is unchanged.
7. Delete the Scratch_Folder and confirm `Test-Path` is false.

If step 5 fails, nothing is copied (Requirement 2.6), the result is reported and the task stops.

The size, the feature list and the name listing are recorded in §8 of this document.

### 2. Stylesheet changes (`frontend/src/styles/index.css`)

Added at the top level, before `@theme`:

```css
/* Estimate Serif: a renamed subset of Source Serif 4 (Adobe, SIL OFL 1.1).
   Licence: /fonts/OFL.txt; credit: THIRD_PARTY_NOTICES.md. PKR figure and chapter titles only. */
@font-face {
  font-family: "Estimate Serif";
  font-style: normal;
  font-weight: 600;
  font-display: optional;
  src: url("/fonts/estimate-serif-600-latin.woff2") format("woff2");
  unicode-range: U+0020-007E, U+00A0, U+2013-2014, U+2018-2019, U+201C-201D, U+2212;
}

/* Metric-tuned fallback (redesign-foundations design §11, Georgia, digits basis). */
@font-face {
  font-family: "Estimate Serif Fallback";
  src: local("Georgia");
  size-adjust: 89.09%;
  ascent-override: 116.29%;
  descent-override: 37.60%;
  line-gap-override: 0%;
}
```

Inside `@theme`, next to `--font-sans` and `--font-mono` (the comment "System font stacks only: no web-font download" is reworded to say the one self-hosted display family is the exception):

```css
  --font-display: "Estimate Serif", "Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif;
```

Inside the existing `@layer base`:

```css
  /* The S-01 PKR figure only: data-figure="pkr" is set by MoneyFigure, rendered with that name only by SheetSummary. */
  [data-figure="pkr"] {
    font-family: var(--font-display);
    font-variant-numeric: lining-nums tabular-nums;
  }
```

Notes:
- The fallback face has no Noto Serif source: Noto Serif metrics were not measured (redesign-foundations §11, "computed only if a Noto face is added"). A Noto source would need its own measured face.
- The selector sits in `@layer base`. The `MoneyFigure` span carries no font utility class, so no utility overrides it. Its parent `<p>` keeps `font-mono text-figure tabular-nums`; the span overrides the inherited family only. Size and line height still come from `text-figure`.
- `font-variant-numeric` is set explicitly, as the Stage 1 check requires, because the font's default digits are already lining and tabular.

### 3. `frontend/index.html`

After the icon link:

```html
    <link rel="preload" href="/fonts/estimate-serif-600-latin.woff2" as="font" type="font/woff2" crossorigin />
```

The icon link stays as it is (Requirement 12.4). Vite leaves absolute `public/` URLs unchanged. The preload is same-origin, so the existing `default-src 'self'` policy covers it.

### 4. Security test (`frontend/src/test/security.test.ts`)

A pure function added to the "checks" block:

```ts
const FONT_FILE = "/fonts/estimate-serif-600-latin.woff2";

/** Every reason index.html breaks the single-preload rule; empty when it is fine. */
function fontPreloadProblems(html: string): string[] {
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const preloads = links.filter((l) => /\brel\s*=\s*["']?preload\b/i.test(l));
  const fonts = preloads.filter((l) => /\bas\s*=\s*["']?font\b/i.test(l) || /\.woff2?\b/i.test(l));
  const problems: string[] = [];
  if (fonts.length !== 1) problems.push(`expected one font preload, found ${fonts.length}`);
  for (const l of fonts) {
    if (!/\bas\s*=\s*["']font["']/i.test(l)) problems.push("preload without as=\"font\"");
    if (!/\btype\s*=\s*["']font\/woff2["']/i.test(l)) problems.push("preload without type=\"font/woff2\"");
    if (!/\scrossorigin(?:\s|=|\/?>)/i.test(l)) problems.push("preload without crossorigin");
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(l)?.[1];
    if (href !== FONT_FILE) problems.push(`preload href ${href ?? "missing"}`);
  }
  return problems;
}
```

New tests:
- "source scan" block: "index.html preloads exactly one font, the Estimate Serif file": `fontPreloadProblems(SOURCES.get("index.html") ?? "")` equals `[]`.
- "the checks catch violations" block: "unsafe font preloads", one expectation each for no preload, two preloads, missing `crossorigin`, missing `as="font"` (a `.woff2` preload with `as="style"`), missing `type`, and a different `href`.

No existing test changes.

### 5. Type tokens (Requirement 10)

| Token | Added? | Reason |
|---|---|---|
| `--font-display` | Yes | The Display_Family stack in one place, for the figure rule and the future chapter titles; Tailwind exposes it as the `font-display` utility. The name matches the row already planned in DESIGN-SYSTEM §10 |
| A figure size token | No | `--text-figure` (2.5rem / 2.75rem, letter-spacing −0.01em) already sizes the PKR figure |
| A chapter-title size token | No | Chapter titles do not exist yet (D4); `--text-2xl` (28/34) or `--text-xl` can serve them. The chapter stage decides, with a token only if no step fits |
| `--font-display` weight token | No | One face (600); no other weight exists to choose |

### 6. Brand component (`frontend/src/components/layout/Brand.tsx`)

The Logomark is a quotation sheet: the sheet outline, two ruled rows, and a double rule under the total, the accounting sign for a final figure. 32 by 32 units, 2-unit strokes on whole-unit coordinates, matching the 2 px control and 4 px panel language. No gradient, glow or glass.

```tsx
export interface BrandProps {
  /** Show the "Spec2Cloud" text next to the mark (default true). */
  wordmark?: boolean;
  className?: string;
}

/** The Logomark paths, shared with favicon.svg (publicAssets.test.ts checks they match). */
export const LOGOMARK_PATHS = ["M7 4h18v24H7z", "M11 10h10", "M11 14h10", "M15 20h6", "M15 23h6"] as const;

export function Brand({ wordmark = true, className }: BrandProps) {
  const mark = (
    <svg
      viewBox="0 0 32 32"
      className="size-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      focusable="false"
      {...(wordmark ? { "aria-hidden": true } : { role: "img", "aria-label": "Spec2Cloud" })}
    >
      {LOGOMARK_PATHS.map((d) => <path key={d} d={d} />)}
    </svg>
  );
  return (
    <span className={cx("inline-flex items-center gap-2", className)} data-brand="">
      {mark}
      {wordmark && <span className="font-sans text-base font-semibold">Spec2Cloud</span>}
    </span>
  );
}
```

`cx` is the project's existing class helper (the import path is taken from `MoneyFigure.tsx`). The component is exported but not imported by the Header or any page (Requirement 11.7).

`Brand.test.tsx` checks:
- with the wordmark: one SVG with `aria-hidden="true"`, the text "Spec2Cloud", and `getByText("Spec2Cloud")` is the only accessible name (no `role="img"`);
- without it: `getByRole("img", { name: "Spec2Cloud" })` and no visible text;
- the SVG uses `currentColor` and no fill or stroke colour literal;
- the markup has no `linearGradient`, `radialGradient`, `filter`, `mask`, `opacity`, `<script`, `<animate`, `href` or `url(`;
- the wordmark has `font-sans` and not `font-display`.

### 7. Favicon (`frontend/public/favicon.svg`)

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <style>
    .sheet { fill: #ffffff; } .line { stroke: #1a1e1a; } .total { stroke: #1f4e8c; }
    @media (prefers-color-scheme: dark) {
      .sheet { fill: #191d1a; } .line { stroke: #e3e7e1; } .total { stroke: #8db4ff; }
    }
  </style>
  <rect class="sheet" width="32" height="32" rx="4"/>
  <g fill="none" stroke-width="2" stroke-linecap="square">
    <path class="line" d="M7 4h18v24H7z"/>
    <path class="line" d="M11 10h10"/>
    <path class="line" d="M11 14h10"/>
    <path class="total" d="M15 20h6"/>
    <path class="total" d="M15 23h6"/>
  </g>
</svg>
```

- Colours are the `surface`, `text` and `ink` tokens of each theme (frontend-design.md). The filled background keeps the mark legible whatever the tab bar colour, including browsers that ignore the media query.
- `<style>` is CSS, not script; it holds no `@import` or `url()`.

`publicAssets.test.ts` (Node environment, `node:fs` loaded with the `nodeModule` pattern from `dist.test.ts`) checks the favicon text:
- `viewBox="0 0 32 32"` and the five `LOGOMARK_PATHS` values, in order;
- a `@media (prefers-color-scheme: dark)` block;
- every hex colour is one of the six token values above;
- no `Gradient`, `<filter`, `filter:`, `<mask`, `mask:`, `opacity`, `blur`, `shadow`, `<script`, `<image`, `href`, `@import` or `url(`.

### 8. Font file checks and record

`publicAssets.test.ts` also checks, without a font library:
- `public/fonts/` holds exactly `estimate-serif-600-latin.woff2` and `OFL.txt`;
- the font file starts with the WOFF2 signature `wOF2`, is at most 60,000 bytes, and its name has no "source" in any case;
- after reading the WOFF2 table directory (header 48 bytes, `numTables` at offset 12, `totalCompressedSize` at offset 20, entries with UIntBase128 lengths) and decompressing the table data with `zlib.brotliDecompressSync`: the data contains "Estimate Serif" as UTF-16BE, does not contain "Source Serif" or "SourceSerif" in UTF-16BE or ASCII, and contains the ASCII feature tags `tnum` and `lnum`;
- `OFL.txt` contains "SIL OPEN FONT LICENSE Version 1.1", "Reserved Font Name" and "Adobe".

The byte search for `tnum` and `lnum` is a guard against a rebuilt file without them; the authoritative check is the `GSUB` feature list read in the Font_Build.

**Font_Build record** (Task 3, 2026-12-12):

| Field | Value |
|---|---|
| Date, tools | 2026-12-12; Python 3.12.10 venv in `%TEMP%\s2c-type-brand`; `fonttools==4.69.1` (pinned), `brotli` 1.2.1 |
| Release, asset, source file | Release `4.005R`; asset `source-serif-4.005_Desktop.zip` (17,634,695 bytes) from `https://github.com/adobe-fonts/source-serif/releases/download/4.005R/source-serif-4.005_Desktop.zip`; source `source-serif-4.005_Desktop/TTF/SourceSerif4Display-Semibold.ttf` (302,412 bytes) |
| Subset output | `subset.woff2`, 13,008 bytes (same as the redesign-foundations measurement) |
| `GSUB` feature list of the final file | `['liga', 'lnum', 'onum', 'pnum', 'tnum']`; `GPOS` `['kern']` |
| `tnum` / `lnum` present | Yes / Yes |
| Code points | All requested present, none extra |
| Size (budget 60 kB) | 13,004 bytes (12.70 KiB) after the rename |
| SHA-256 of the shipped file | `B56F7E5C3FD2E8D734CB7F0E21D61075ADD5DD3E57B7BA17E9EEC13F1C88804E` |
| Name records (platform 3/1, language 0x0409) | 0 © 2014 - 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’. (kept); 1 Estimate Serif Semibold; 2 Regular; 3 4.005;S2C;EstimateSerif-Semibold; 4 Estimate Serif Semibold; 5 Version 4.005;hotconv 1.1.0;makeotfexe 2.6.0; 6 EstimateSerif-Semibold; 7 Source is a trademark of Adobe in the United States and/or other countries. (kept); 8 Adobe; 9 Frank Grießhammer; 11 http://www.adobe.com/type; 13 OFL licence description (kept); 14 http://scripts.sil.org/OFL (kept); 16 Estimate Serif; 17 Semibold. Only IDs 0 and 7 contain "Source" |
| IDs 0, 7, 13, 14 byte-identical to the source | Yes (4 records compared by `rename.py`) |
| Licence file | `LICENSE.md` copied unchanged to `frontend/public/fonts/OFL.txt` (4,492 bytes, LF line endings, SHA-256 `75784A295293A8992F5A8D99210566E0064A012E6DAB6731305E3787F15896C7`); git stores both files unconverted (`git hash-object` equals `--no-filters`) |
| Scratch_Folder deleted | Yes (`Test-Path` false) |

**Repeating the build** (no scratch folder needed beforehand):

```powershell
$d = "$env:TEMP\s2c-type-brand"
python -m venv "$d\venv"
& "$d\venv\Scripts\python.exe" -m pip install fonttools==4.69.1 brotli
Invoke-WebRequest -Uri "https://github.com/adobe-fonts/source-serif/releases/download/4.005R/source-serif-4.005_Desktop.zip" -OutFile "$d\desktop.zip"
Expand-Archive "$d\desktop.zip" -DestinationPath "$d\src"
# run from $d:
.\venv\Scripts\pyftsubset.exe src\source-serif-4.005_Desktop\TTF\SourceSerif4Display-Semibold.ttf --unicodes="U+0020-007E,U+00A0,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2212" --layout-features="kern,liga,tnum,lnum,pnum,onum" --no-hinting --flavor=woff2 --output-file=subset.woff2
.\venv\Scripts\python.exe rename.py
```

`rename.py`, saved next to `subset.woff2`:

```python
"""Rename the subset to Estimate Serif (redesign-type-and-brand design section 1, step 4)."""
import os
import sys

from fontTools.ttLib import TTFont

D = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(D, "subset.woff2")
OUT = os.path.join(D, "estimate-serif-600-latin.woff2")

NEW = {
    1: "Estimate Serif Semibold",
    3: "4.005;S2C;EstimateSerif-Semibold",
    4: "Estimate Serif Semibold",
    6: "EstimateSerif-Semibold",
    16: "Estimate Serif",
    17: "Semibold",
}
KEEP = (0, 7, 13, 14)


def snapshot(font, ids):
    return {(r.nameID, r.platformID, r.platEncID, r.langID): bytes(r.string) for r in font["name"].names if r.nameID in ids}


font = TTFont(SRC)
before = snapshot(font, KEEP)
present = {r.nameID for r in font["name"].names}
for name_id, value in NEW.items():
    if name_id not in present:
        print(f"ID {name_id} not present; not added")
        continue
    for r in font["name"].names:
        if r.nameID == name_id:
            r.string = value
font.flavor = "woff2"
font.save(OUT)

after = snapshot(TTFont(OUT), KEEP)
if before != after:
    print("FAIL: a protected record (IDs 0, 7, 13, 14) changed")
    sys.exit(1)
print(f"protected records unchanged: {len(before)} records for IDs {KEEP}")
print("saved", OUT, os.path.getsize(OUT), "bytes")
```

The check step (`verify.py`) printed the size against 60,000 bytes, the `GSUB` and `GPOS` feature tags, the code points against the requested list, and every name record with a "contains Source" flag, and exited non-zero unless `tnum` and `lnum` were present, the size was within budget and only IDs 0 and 7 contained "Source". The same facts can be read with `fontTools.ttLib.TTFont` on the shipped file. With the same release, tools and command, the result should match the SHA-256 above; a different fonttools or brotli version may change the bytes but not the checks.

### 9. Notices (`THIRD_PARTY_NOTICES.md`)

```markdown
# Third-party notices

## Estimate Serif (frontend/public/fonts/estimate-serif-600-latin.woff2)

Based on Source Serif 4 by Adobe, SIL OFL 1.1.

- Source: https://github.com/adobe-fonts/source-serif, release 4.005R, file `TTF/SourceSerif4Display-Semibold.ttf`.
- This file is a Modified Version under the SIL Open Font License 1.1: a subset (Basic Latin and a few punctuation marks) converted to WOFF2 and renamed, because "Source" is a Reserved Font Name.
- Copyright 2014 - 2023 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'. Source is a trademark of Adobe in the United States and/or other countries.
- Licence: SIL Open Font License 1.1, full text in `frontend/public/fonts/OFL.txt` (served at `/fonts/OFL.txt`).
```

The copyright line is copied exactly from `LICENSE.md` at build time, including its quotation marks.

### 10. Proposal_Diffs (drafts; final text shown for approval in the tasks)

**`.kiro/steering/frontend-design.md`** (family names and status only):

```diff
-  - **Source Serif 4** (SIL OFL 1.1), only for the PKR figure and chapter titles;
-  - **status:** not yet added. Approval is conditional on the Task 5 measurement of the redesign-foundations spec (see `tech-stack.md`, Approved assets);
+  - **Estimate Serif**, a renamed subset of Source Serif 4 (Adobe, SIL OFL 1.1; renamed because "Source" is a Reserved Font Name), only for the PKR figure and chapter titles;
+  - **status:** added in the redesign-type-and-brand spec as `/fonts/estimate-serif-600-latin.woff2`; licence in `/fonts/OFL.txt`, credit in `THIRD_PARTY_NOTICES.md` (see `tech-stack.md`, Approved assets);
@@
-  - fallback stack `"Source Serif 4 Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`, so the offline demo still works without it;
+  - fallback stack `"Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`, so the offline demo still works without it;
@@
-    - a metric-tuned fallback face, `"Source Serif 4 Fallback"`, declared with `local()` sources only ...
+    - a metric-tuned fallback face, `"Estimate Serif Fallback"`, declared with `local()` sources only ...
```

**`.kiro/steering/tech-stack.md`**, the one row (values in brackets are filled from §8):

```diff
-| Source Serif 4 (Adobe, https://github.com/adobe-fonts/source-serif) | Font | SIL Open Font License 1.1 | 2026-12-11, ... **conditional** | PKR figure and chapter titles only; ... | Font_Measurement passed 2026-12-11 (...); approval still conditional on the two Stage 1 checks ...; file not yet added. |
+| Estimate Serif: renamed subset of Source Serif 4 (Adobe, https://github.com/adobe-fonts/source-serif) | Font | SIL Open Font License 1.1 | 2026-12-11, by the maintainer (redesign-foundations spec); Stage 1 checks done [date] (redesign-type-and-brand spec) | PKR figure and chapter titles only; one subsetted WOFF2 with `tnum` and `lnum`, at most 60 kB, self-hosted; rules in `frontend-design.md` | Added [date] as `frontend/public/fonts/estimate-serif-600-latin.woff2` ([bytes] bytes, release 4.005R, tnum and lnum present). Licence checked: Modified Version, Reserved Font Name "Source" not used; OFL text in `/fonts/OFL.txt`, credit in `THIRD_PARTY_NOTICES.md`; `font-variant-numeric: lining-nums tabular-nums` set on the PKR figure. |
```

**`frontend/src/styles/tokens.test.ts`**:
- `APPROVED_FONT_FAMILY = "Estimate Serif"`; `FALLBACK_FAMILY = /^Estimate Serif Fallback(?: [A-Za-z][A-Za-z ]*)?$/`.
- In P1–P4 and N1–N9, every `"Source Serif 4"` and `"Source Serif 4 Fallback"` family becomes `"Estimate Serif"` and `"Estimate Serif Fallback"`, the P1 URL becomes `/fonts/estimate-serif-600-latin.woff2`, and the expected-problem strings change their family prefix to match. P4 becomes `"Estimate Serif Fallback Noto"`. No expected problem is removed.
- P5 is renamed from "the real index.css, which has no @font-face" to "the real index.css, with its Estimate Serif face and fallback face" (its source stays `css`, so it now checks the real faces).
- Added: N10 "the old reserved name", a face with `font-family: "Source Serif 4"` and a valid source, expects `["family Source Serif 4"]`.
- Added to the "colour tokens"/type block: "declares the Estimate Serif face once, its Georgia fallback and the display stack" (one `font-family: "Estimate Serif";` face with the exact `src`, the four override values, the `--font-display` stack); "the PKR figure rule uses the display family with lining tabular figures" (the `[data-figure="pkr"]` block contains `font-family: var(--font-display)` and `font-variant-numeric: lining-nums tabular-nums`); "only the PKR figure selector uses the display family" (`var(--font-display)` appears once in `index.css`).

**`docs/design/DESIGN-SYSTEM.md`**: the `font-display` token row names `"Estimate Serif", "Estimate Serif Fallback", ...` with status "added (Stage 1)"; §20.5 names Estimate Serif as the renamed subset, with the reason, the file, the licence file and the notices file.

**`docs/design/RESOURCE-MAP.md`**: the asset row becomes "Estimate Serif (renamed subset of Source Serif 4)", status "Added [date]", with the file and licence locations.

### 11. Box_Measurement (Requirement 9)

Filled from the Maintainer's numbers, as given:

| Field | Value |
|---|---|
| Date, Chrome version, viewport, preset | Not measured: skipped by the maintainer on 2026-12-15 |
| PKR_Figure box with the font (width × height px) | Not measured: skipped by the maintainer on 2026-12-15 |
| PKR_Figure box with the font blocked, fallback only (width × height px) | Not measured: skipped by the maintainer on 2026-12-15 |
| Difference (px) | Not measured: skipped by the maintainer on 2026-12-15 |

Suggested method for the Maintainer (no script): in DevTools, select the `[data-figure="pkr"]` span after a "Campus Carpool FYP" result, read its box in the Computed or Layout pane; then block `/fonts/estimate-serif-600-latin.woff2` with Network request blocking, disable the cache, reload and repeat. `font-display: optional` means a slow first load may already show the fallback; DevTools' Rendering pane shows which face is used.

## Data Models

No runtime data model is added. Test-side constants: `FONT_FILE` (security test), `LOGOMARK_PATHS` (exported by `Brand.tsx`, read by the favicon test), and the favicon token colours.

## Correctness Properties

- **P1 (one family, no reserved name).** Every `@font-face` in `index.css` is either "Estimate Serif" with one same-origin WOFF2 source and `font-display: optional`, or an "Estimate Serif Fallback" face with `local()` sources only. Checked by `fontFaceProblems()` on the real stylesheet and cases P1–P5, N1–N10.
- **P2 (one preload).** `index.html` has exactly one font preload, for `FONT_FILE`, with `as`, `type` and `crossorigin`. Checked by `fontPreloadProblems()` and its violation cases.
- **P3 (one use).** `var(--font-display)` is used once, by `[data-figure="pkr"]`.
- **P4 (shipped file).** The file is WOFF2, at most 60 kB, holds the new names and no "Source Serif" name, and contains `tnum` and `lnum`. Checked by `publicAssets.test.ts`; the Font_Build's `verify.py` checks the same with fontTools.
- **P5 (flat mark).** The Logomark and favicon contain no gradient, filter, mask, opacity, script or external reference, and share one set of paths.

## Error Handling

- Font_Build failure (missing feature, size over budget, a reserved name left, a protected record changed): nothing is copied, the result is reported, the task stops; no rule changes.
- Network failure during the download: retry once; if it fails twice, stop and report (vibe rule).
- Font not loaded at run time (offline cache, slow network, blocked): `font-display: optional` keeps the Fallback_Face for that page view; the figure keeps its box size by the overrides.
- A Box_Measurement difference: reported; overrides change only with approval.

## Testing Strategy

Only the Named_Tests run, each alone, plus `npm run typecheck` and `npm run lint`:
- `npx vitest run src/styles/tokens.test.ts`
- `npx vitest run src/test/security.test.ts`
- `npx vitest run src/test/publicAssets.test.ts`
- `npx vitest run src/components/layout/Brand.test.tsx`

No build, no Playwright, no full Vitest suite, no browser script. Expected change in the full suite (for the Maintainer's run): `tokens.test.ts` +4 (N10 and three stylesheet cases), `security.test.ts` +2, `publicAssets.test.ts` and `Brand.test.tsx` new; the exact counts are reported when the tests are written. No existing test is deleted or weakened; P5 is renamed only.
