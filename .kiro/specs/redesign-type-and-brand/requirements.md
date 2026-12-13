# Requirements Document

## Introduction

Stage 1 of "The Estimate" redesign (`docs/design/DESIGN-SYSTEM.md` §20). It adds three things and nothing else:
1. the display font, a renamed subset of Source Serif 4 served as **Estimate Serif**;
2. type tokens, only where they are needed;
3. a logomark with wordmark (a component, not yet placed) and a new `favicon.svg`.

It builds on the redesign-foundations spec, whose `design.md` §11 records the passed Font_Measurement (release 4.005R, `TTF/SourceSerif4Display-Semibold.ttf`, 13,008 bytes, `tnum` and `lnum` present), the regeneration command, the Georgia fallback metrics and the two Stage 1 checks. The redesign-foundations spec files stay unchanged.

Out of scope: the Header, every page, every report component, every backend file, the chapter strip and chapter sections, and any other UI component. No npm package is added. The agent does not commit, does not run a build, Playwright, any browser-driving script or the full test suites; it runs only the test files it changes or adds.

Requirements approved by the Maintainer on 2026-12-12, with the changes recorded under "Decisions".

### Licence findings (read 2026-12-12)

Sources: `LICENSE.md` in `source-serif-4.005_Desktop.zip` (release 4.005R), and the OFL-FAQ version 1.1-update8 at https://openfontlicense.org/ofl-faq/. Phrases are quoted briefly; the rest is paraphrased.

- **Reserved Font Name.** `LICENSE.md` opens with Adobe's copyright notice "with Reserved Font Name 'Source'", followed by the full SIL OFL 1.1 text. "Source" is also stated to be an Adobe trademark.
- **A subset is a Modified Version.** The OFL defines a Modified Version as a derivative made by "adding to, deleting, or substituting" components. The FAQ (section 2) says removing parts of a font for web delivery, "including unused glyphs and smart font code, is considered modification", which "would not normally allow the use of RFNs". A reserved name is allowed only for a Functionally Equivalent web font (the full character inventory and smart behaviour). The planned subset keeps about 103 code points and drops many features, so it is not Functionally Equivalent.
- **Renaming.** Condition 3 forbids a Reserved Font Name in a Modified Version, and limits that to "the primary font name as presented to the users". The FAQ adds that the internal names must change, that users must not see the reserved name in font menus, and that individual words of the reserved name may not be used. "Estimate Serif" contains no word of "Source"; "Serif" is not reserved. The FAQ asks for names that do not reuse almost all the letters of the original; "Estimate Serif" does not.
- **Notices.** Condition 2 requires each copy to contain the copyright notice and the licence, as stand-alone text files or in machine-readable metadata fields. The FAQ forbids removing the copyright statement from the font. Condition 5 keeps the subset under the OFL only.
- **Credit.** Condition 4 forbids using the copyright holder's or author's names to promote a Modified Version, except to acknowledge their contribution. The FAQ allows naming the original in documentation provided no one could mistake the derivative for the original. A credit line in `THIRD_PARTY_NOTICES.md` and the licence file is therefore an acknowledgement, not a name.
- **What the source font's name table holds** (read with fontTools 4.69.1 in a scratch folder, since deleted). Records containing "Source": ID 0 (copyright notice), ID 1 ("Source Serif 4 Display Semibold"), ID 3 (unique ID "4.005;ADBO;SourceSerif4Display-Semibold;ADOBE"), ID 4 (full name), ID 6 (PostScript name "SourceSerif4Display-Semibold"), ID 7 (trademark notice) and ID 16 (typographic family "Source Serif 4 Display"). ID 17 (typographic subfamily) is present and reads "Semibold". IDs 13 and 14 hold the licence description and URL and do not contain "Source". pyftsubset 4.69.1 keeps all standard name IDs (0–255) by default, so IDs 13 and 14 survive the recorded command.
- No licence point is left open.

### Decisions (Maintainer, 2026-12-12)

- **D1. Name records.** Rename IDs 1, 3, 4, 6 and 16, and ID 17 (present). ID 3 is rewritten to name Estimate Serif. IDs 0, 7, 13 and 14 stay unchanged.
- **D2. PKR figure selector and its scope.** The figure is styled from `frontend/src/styles/index.css` through `[data-figure="pkr"]`, so no component file changes. Scope, checked in the source on 2026-12-12: `data-figure` is set only by `MoneyFigure.tsx`, and the only render with `name="pkr"` is in `SheetSummary.tsx` (the S-01 Summary figure on `/plan`). The landing Sample_Preview renders its figure as `<p data-preview-pkr>` without `MoneyFigure`, so **the selector does not apply to the landing preview figure**. No other PKR value (the bullet graph, line items, the key-figures list) carries the attribute.
- **D3. Layout shift.** No browser-driving script and no build for measurement. The Maintainer measures the figure's box size with and without the font in Chrome DevTools and gives the numbers; the agent records them.
- **D4. Chapter titles.** They do not exist yet, so this stage adds the display-family token and applies it to no heading.
- **D5. Stale documents.** `docs/design/DESIGN-SYSTEM.md` (the type token table and §20.5) and `docs/design/RESOURCE-MAP.md` are updated through Proposal_Diffs.

## Glossary

- **Web_App**: the React app in `frontend/`.
- **Maintainer**: the project owner, who approves every Proposal_Diff and commits.
- **Proposal_Diff**: a unified diff shown to the Maintainer before a steering file, document or test is changed; applied only after explicit approval.
- **Scratch_Folder**: `%TEMP%\s2c-type-brand`, outside the repository, with its own Python virtual environment; deleted at the end of the Font_Build.
- **Source_Font**: `TTF/SourceSerif4Display-Semibold.ttf` from `source-serif-4.005_Desktop.zip`, release `4.005R` of https://github.com/adobe-fonts/source-serif.
- **Font_Build**: the steps in the Scratch_Folder that subset the Source_Font with the recorded pyftsubset command and rename it.
- **Display_Family**: the CSS and font family name "Estimate Serif".
- **Display_Font_File**: the one shipped file, `frontend/public/fonts/estimate-serif-600-latin.woff2`, served at `/fonts/estimate-serif-600-latin.woff2`.
- **Fallback_Face**: the `@font-face` named "Estimate Serif Fallback", with `local()` sources only and the Georgia metric overrides.
- **Licence_File**: `frontend/public/fonts/OFL.txt`, served from the Web_App's own origin, holding Adobe's copyright notice with its Reserved Font Name statement and the full SIL OFL 1.1 text, copied from the release's `LICENSE.md`.
- **Notices_File**: `THIRD_PARTY_NOTICES.md` in the repository root.
- **Name_Table**: the font's OpenType `name` table.
- **PKR_Figure**: the S-01 Summary figure, the only element with `data-figure="pkr"` (D2).
- **Display_Token**: the Tailwind theme variable `--font-display` that holds the Display_Family stack.
- **Brand_Component**: a React component that renders the Logomark and the Wordmark.
- **Logomark**: the Spec2Cloud SVG mark.
- **Wordmark**: the product name "Spec2Cloud" as text next to the Logomark.
- **Favicon**: `frontend/public/favicon.svg`.
- **Named_Test**: a test file this spec changes or adds: `frontend/src/styles/tokens.test.ts`, `frontend/src/test/security.test.ts`, `frontend/src/test/publicAssets.test.ts` (new) and `frontend/src/components/layout/Brand.test.tsx` (new).
- **Box_Measurement**: the Maintainer's Chrome DevTools measurement of the PKR_Figure's box (Requirement 9).

## Requirements

### Requirement 1: Licence check before anything is added

**User Story:** As the Maintainer, I want the licence read and reported before the font enters the repository, so that the shipped file respects the SIL OFL and Adobe's Reserved Font Name.

#### Acceptance Criteria

1. THE requirements document SHALL report what `LICENSE.md` of release 4.005R and the OFL-FAQ say about Modified Versions, Reserved Font Names, web subsets, notices and credit, quoting only short phrases.
2. IF a licence point is unclear, THEN THE agent SHALL stop and ask the Maintainer, and SHALL NOT decide it.
3. THE Display_Font_File SHALL NOT be added before the Maintainer has approved the requirements document.

### Requirement 2: Font build outside the repository

**User Story:** As the Maintainer, I want the font built reproducibly outside the repository, so that only the final file enters it.

#### Acceptance Criteria

1. THE Font_Build SHALL run only in the Scratch_Folder, with Python packages installed only in the Scratch_Folder's virtual environment.
2. THE Font_Build SHALL download release `4.005R` (`source-serif-4.005_Desktop.zip`) and use the Source_Font.
3. THE Font_Build SHALL subset with the recorded command: unicodes `U+0020-007E, U+00A0, U+2013, U+2014, U+2018, U+2019, U+201C, U+201D, U+2212`, layout features `kern, liga, tnum, lnum, pnum, onum`, `--no-hinting`, `--flavor=woff2`.
4. WHEN the Font_Build finishes, THE agent SHALL read the Display_Font_File's own `GSUB` feature list and report whether `tnum` and `lnum` are both present.
5. WHEN the Font_Build finishes, THE agent SHALL report the Display_Font_File's size in bytes and KiB against the 60 kB budget.
6. IF `tnum` or `lnum` is absent, or the size exceeds 60 kB, THEN THE agent SHALL not add the file, SHALL report the result, and SHALL NOT change any font rule.
7. THE repository SHALL receive only the Display_Font_File and the Licence_File from the Font_Build.
8. WHEN the Display_Font_File has been copied into the repository, THE agent SHALL delete the Scratch_Folder and confirm that it no longer exists.

### Requirement 3: Renaming the font

**User Story:** As the Maintainer, I want the shipped font renamed, so that the Modified Version does not use the Reserved Font Name "Source".

#### Acceptance Criteria

1. THE Font_Build SHALL rename the font with fontTools in the Name_Table: ID 1 to "Estimate Serif Semibold", ID 4 to "Estimate Serif Semibold", ID 6 to "EstimateSerif-Semibold", ID 16 to "Estimate Serif" and ID 17 to "Semibold" (D1).
2. THE Font_Build SHALL rewrite name ID 3 to the identifier "4.005;S2C;EstimateSerif-Semibold", which names Estimate Serif and not "Source" (D1).
3. THE Font_Build SHALL keep name IDs 0, 7, 13 and 14 byte-for-byte unchanged (D1).
4. WHEN the rename is done, THE agent SHALL list every Name_Table record of the Display_Font_File and show that no record other than IDs 0 and 7 contains "Source".
5. THE Display_Font_File's file name SHALL NOT contain "source", in any letter case.
6. THE Display_Family declared in CSS SHALL NOT contain "Source".
7. WHEN the rename is done, THE agent SHALL confirm that the renamed file still lists `tnum` and `lnum` in its own `GSUB` feature list, and report its final size.

### Requirement 4: Licence file and notices

**User Story:** As the Maintainer, I want the OFL text, Adobe's notice and a credit shipped with the font, so that every copy meets licence condition 2 and the credit never sits in the font's name.

#### Acceptance Criteria

1. THE Licence_File SHALL contain Adobe's copyright notice with its Reserved Font Name statement and the full SIL OFL 1.1 text, copied unchanged from the release's `LICENSE.md`.
2. THE Web_App SHALL serve the Licence_File from its own origin, next to the Display_Font_File.
3. THE Notices_File SHALL credit the Display_Font_File as "based on Source Serif 4 by Adobe, SIL OFL 1.1", name the release and the source URL, state that the file is a renamed subset (a Modified Version), and point to the Licence_File.
4. THE Display_Font_File's Name_Table SHALL NOT carry the credit.

### Requirement 5: Family-name change in steering, documents and tests

**User Story:** As the Maintainer, I want the family-name change applied only through diffs I approve, so that the font rule itself stays as approved.

#### Acceptance Criteria

1. THE agent SHALL show a Proposal_Diff for `.kiro/steering/frontend-design.md` that changes the family names (Display_Family and Fallback_Face) and the "status" line only.
2. THE agent SHALL show a Proposal_Diff for the Source Serif 4 row of the "Approved assets" table in `.kiro/steering/tech-stack.md` that records the Display_Family, the file name, the measured size and the licence check.
3. THE agent SHALL show a Proposal_Diff for `frontend/src/styles/tokens.test.ts` that changes the `APPROVED_FONT_FAMILY` constant, the `FALLBACK_FAMILY` pattern and the family names in the existing cases P1–P5 and N1–N9.
4. THE agent SHALL apply a Proposal_Diff only after the Maintainer approves it.
5. THE Proposal_Diffs SHALL NOT change the font rule's budget, required features, loading rules, use limits or self-hosting rule.
6. THE Proposal_Diff for `tokens.test.ts` SHALL NOT delete or weaken any case.
7. THE agent SHALL show Proposal_Diffs for `docs/design/DESIGN-SYSTEM.md` (the `font-display` token row and §20.5) and `docs/design/RESOURCE-MAP.md` that name the Display_Family and its status (D5).
8. THE agent SHALL NOT change any file of the redesign-foundations spec.

### Requirement 6: Font faces

**User Story:** As a user on a slow connection, I want the PKR figure to keep its size and face while I read it, so that the number never jumps or changes.

#### Acceptance Criteria

1. THE stylesheet `frontend/src/styles/index.css` SHALL declare exactly one `@font-face` for the Display_Family, weight 600, style normal, `font-display: optional`, with one `src` of `url("/fonts/estimate-serif-600-latin.woff2") format("woff2")`.
2. THE stylesheet SHALL declare the Fallback_Face with `local()` sources only (Georgia first) and the Georgia digit-basis overrides from redesign-foundations `design.md` §11: `size-adjust: 89.09%`, `ascent-override: 116.29%`, `descent-override: 37.60%`, `line-gap-override: 0%`.
3. THE Display_Token SHALL hold the stack `"Estimate Serif", "Estimate Serif Fallback", ui-serif, Georgia, Cambria, "Times New Roman", serif`.
4. THE stylesheet's `@font-face` rules SHALL pass the `fontFaceProblems()` check in `tokens.test.ts`.
5. THE Web_App SHALL load no font from another origin.

### Requirement 7: Single preload

**User Story:** As the Maintainer, I want exactly one preload for the one file, checked by a test, so that the font arrives early and no second font is ever preloaded.

#### Acceptance Criteria

1. THE file `frontend/index.html` SHALL contain exactly one `<link rel="preload">` with `as="font"`, `type="font/woff2"`, `crossorigin` and `href="/fonts/estimate-serif-600-latin.woff2"`.
2. THE test `frontend/src/test/security.test.ts` SHALL fail when `index.html` has no font preload, more than one, a preload without `crossorigin`, `as="font"` or `type="font/woff2"`, or a preload whose `href` is not the Display_Font_File.
3. THE security test SHALL include deliberate-violation cases that prove each failure in criterion 2 fires.

### Requirement 8: Where the display font is used

**User Story:** As a reader of the estimate, I want the serif only on the PKR figure, so that it marks the one number that matters.

#### Acceptance Criteria

1. THE stylesheet SHALL apply the Display_Token and `font-variant-numeric: lining-nums tabular-nums` to the PKR_Figure through the `[data-figure="pkr"]` selector, without changing any component file (D2).
2. THE `[data-figure="pkr"]` rule SHALL reach only the S-01 Summary figure; THE landing Sample_Preview figure, the bullet graph, the line items and the key-figures list SHALL keep their current font (D2).
3. THE Display_Token SHALL be available as a utility for chapter titles, and THE Web_App SHALL apply it to no other element in this stage (D4).
4. THE PKR_Figure SHALL keep its current text, size token (`text-figure`) and accessible content.

### Requirement 9: PKR figure box size with and without the font

**User Story:** As the Maintainer, I want the PKR figure's box measured with and without the display font, so that the fallback metrics are shown to keep the figure's size.

#### Acceptance Criteria

1. THE agent SHALL NOT write or run a browser-driving script, and SHALL NOT run a build for this measurement (D3).
2. WHEN the font changes are in place, THE agent SHALL ask the Maintainer for the Box_Measurement: the PKR_Figure's box width and height in Chrome DevTools with the Display_Font_File loaded, and with it blocked so only the Fallback_Face applies.
3. WHEN the Maintainer gives the Box_Measurement, THE agent SHALL record the date, the browser version, the viewport, the preset, both box sizes and their difference in pixels in this spec's `design.md`, as given.
4. IF the two boxes differ, THEN THE agent SHALL report the difference and SHALL NOT change the metric overrides or the font rule without the Maintainer's approval.

### Requirement 10: Type tokens

**User Story:** As a developer, I want type tokens only where they are needed, so that the scale stays small.

#### Acceptance Criteria

1. THE stylesheet SHALL add the Display_Token.
2. WHERE an existing type step (`text-figure`, `text-2xl` and the rest of the scale) serves the PKR_Figure and the future chapter titles, THE stylesheet SHALL add no new size token.
3. THE design document SHALL state, for each type token added or not added, the reason.

### Requirement 11: Logomark and wordmark component

**User Story:** As a visitor, I want a simple, recognisable mark, so that Spec2Cloud has an identity that fits the printed-quotation style.

#### Acceptance Criteria

1. THE Brand_Component SHALL render the Logomark as an inline SVG and the Wordmark "Spec2Cloud" as text.
2. THE Logomark SHALL use `currentColor` only, so it works in both themes.
3. THE Logomark SHALL contain no gradient, filter, blur, shadow, mask, opacity below 1, script, external reference or animation.
4. THE Logomark SHALL be `aria-hidden="true"` when the Wordmark is shown, so the accessible name is "Spec2Cloud" once.
5. WHERE the Brand_Component is rendered without the Wordmark, THE Logomark SHALL carry the accessible name "Spec2Cloud".
6. THE Wordmark SHALL use the system sans stack, not the Display_Family.
7. THE Brand_Component SHALL NOT be placed in the Header or any page in this stage.
8. THE Brand_Component SHALL have a component test that checks criteria 1 to 6.

### Requirement 12: Favicon

**User Story:** As a visitor with many tabs, I want a clear favicon in light and dark browser UI, so that I can find the Spec2Cloud tab.

#### Acceptance Criteria

1. THE Favicon SHALL draw the Logomark at 32 by 32 units.
2. THE Favicon SHALL stay legible on light and dark tab bars, with colours from the theme tokens, switched by a `prefers-color-scheme` media query inside the SVG.
3. THE Favicon SHALL contain no gradient, filter, blur, shadow, mask, script or external reference.
4. THE file `frontend/index.html` SHALL keep its single `<link rel="icon" type="image/svg+xml" href="/favicon.svg">`.
5. A test SHALL check criteria 2 and 3 by reading `favicon.svg` as text.

### Requirement 13: Scope and verification

**User Story:** As the Maintainer, I want Stage 1 kept to its scope and verified honestly, so that the demo keeps working and I can review it quickly.

#### Acceptance Criteria

1. THE agent SHALL NOT change the Header, any page, any report component, any backend file, `package.json` or `package-lock.json`.
2. THE agent SHALL run only the Named_Tests, plus `npm run typecheck` and `npm run lint`, each alone.
3. THE agent SHALL NOT run a build, Playwright tests or the full Vitest suite.
4. THE agent SHALL NOT commit or push.
5. WHEN the stage is done, THE agent SHALL list every changed and added file, confirm with `git status` that no other file changed, and confirm that `git diff --stat -- frontend/package.json frontend/package-lock.json` is empty.
6. THE agent SHALL update `PROGRESS.md`.
