# Requirements Document

## Introduction

Stage 0 of the Spec2Cloud frontend redesign ("The Estimate"). It prepares the rules the later stages will build under:
- steering;
- the design documentation;
- the dependency policy;
- three narrowly scoped test-policy changes.

It writes no component, page or visual code, adds no font file and installs nothing.

The decisions below were made by the maintainer and are fixed inputs (sources: `docs/design/redesign/BRAINSTORM-01.md`, `BRAINSTORM-02.md`):

1. **Direction.** "The Estimate": a statement-style Cost hero, a status-strip chapter bar, four chapters in one report route, and a landing page that shows a blank quotation, which fills with a real labelled sample only after the user interacts.
2. **Fonts.** One self-hosted serif family, Source Serif 4, for the PKR figure and chapter titles only. Subsetted WOFF2, no CDN, with a system fallback stack. Measured against a 60 kB budget before it is added. The file itself is not added in this spec.
3. **Chapters.** Cost, Architecture, Free path, Risks and assumptions. Sheets S-01 to S-06 stay as sub-sections. The chapter bar never writes the URL hash.
4. **Tests.** Sheet-heading tests may be updated later. Every changed test is listed, assertions are re-pointed and none is deleted or weakened.
5. **Dependencies.** The blanket "no new dependency without asking" rule is replaced by an adoption gate. No library is approved. Motion stays a conditional fallback with a written trigger.

The three test files named by the maintainer are located at `frontend/src/styles/tokens.test.ts`, `frontend/src/lib/motion.audit.test.ts` and `frontend/src/test/dist.test.ts`. The maintainer's reference to `frontend/tests/` meant these files. Of these, only `tokens.test.ts` and `dist.test.ts` change in Stage 0. The motion-audit exceptions are planned here but land with the stage that builds each hook (Requirement 8).

## Glossary

- **Stage_0**: the work this spec covers. Documents, steering and the Named_Tests only.
- **Maintainer**: the person who approves each change.
- **Steering**: the files in `.kiro/steering/`.
- **Direction_Docs**: `docs/design/DESIGN-SYSTEM.md`, `docs/design/RESOURCE-MAP.md`, `docs/design/DESIGN-DIRECTIONS.md` and `README.md`.
- **Named_Tests**: exactly `frontend/src/styles/tokens.test.ts` and `frontend/src/test/dist.test.ts`.
- **Motion_Audit**: `frontend/src/lib/motion.audit.test.ts`. It is unchanged in Stage 0.
- **Planned_Test_Change**: a test change recorded in this spec for a later stage, with its file, its scope and the stage that applies it.
- **Scratch_Folder**: a folder outside the repository, for example under `%TEMP%`, used for measurements and deleted afterwards.
- **Font_Measurement**: the record of the Source Serif 4 subset measured in the Scratch_Folder:
  - the source version and licence;
  - the subset ranges and the OpenType features kept;
  - whether `tnum` and `lnum` are present;
  - the WOFF2 size in bytes with those features included;
  - the date and the commands used.
- **Protected_Paths**: `backend/`, `spec2cloud/`, `app.py`, `gemini_service.py`, `pricing.json`, `requirements*.txt`, `.streamlit/`, `tests/`, `frontend/src` apart from the Named_Tests (which includes the Motion_Audit), `frontend/tests/`, `frontend/package.json` and `frontend/package-lock.json`.
- **Approved_Display_Family**: Source Serif 4, the only non-system font family the frontend may use. It is limited to the PKR figure and chapter titles.
- **Adoption_Gate**: the written conditions a new npm package, copied third-party source or bundled asset must satisfy before the Maintainer approves it.
- **Motion_Trigger**: the written condition under which the Motion library may be brought to the Adoption_Gate.
- **Planned_Hooks**: the motion mechanisms named in BRAINSTORM-02:
  - `useFlipList`, the line-items reorder;
  - the chapter-strip underline;
  - the reading-progress rule.
- **Reading_Progress_Rule**: the 2 px rule under the chapter strip, driven by CSS scroll-driven animation.
- **Chapter**: one of Cost, Architecture, Free path, and Risks and assumptions.
- **Baseline_Results**: the last verified frontend results:
  - typecheck and lint pass;
  - Vitest 2,387 passed in 79 files with `S2C_CHECK_DIST=1`, otherwise 2,381 passed and 1 skipped;
  - Playwright 156 passed in 11 files.
- **Proposal_Diff**: a unified diff of a steering or document change, shown to the Maintainer before it is applied.

## Requirements

### Requirement 1: Scope of Stage 0

**User Story:** As the Maintainer, I want Stage 0 limited to documents, steering and the three named tests, so that the app's behaviour cannot change before the redesign is built.

#### Acceptance Criteria

1. THE Stage_0 SHALL change only files in `.kiro/steering/`, the Direction_Docs, `PROGRESS.md`, the files in `.kiro/specs/redesign-foundations/`, and the Named_Tests.
2. THE Stage_0 SHALL NOT create, change or delete any file in the Protected_Paths.
3. THE Stage_0 SHALL NOT add a component, page, stylesheet, font file or other visual asset.
4. THE Stage_0 SHALL NOT install, update or remove any package, and SHALL NOT change any lockfile.
5. THE Stage_0 SHALL NOT approve any new library.
6. THE Stage_0 SHALL delete the Scratch_Folder after each measurement.

### Requirement 2: Approval of each change

**User Story:** As the Maintainer, I want to see every steering and document change before it is applied, so that nothing changes the project's rules without my consent.

#### Acceptance Criteria

1. WHEN a Steering file or Direction_Doc is to be changed, THE Stage_0 SHALL present a Proposal_Diff of that change before applying it.
2. IF the Maintainer rejects a Proposal_Diff, THEN THE Stage_0 SHALL leave that file unchanged.
3. THE Stage_0 SHALL apply a Proposal_Diff only in the form the Maintainer approved.

### Requirement 3: Direction in steering

**User Story:** As a future implementer, I want the frontend steering to describe "The Estimate", so that later stages build the approved direction and not the old one.

#### Acceptance Criteria

1. THE `.kiro/steering/frontend-design.md` SHALL name "The Estimate" as the frontend direction, and SHALL describe the statement-style Cost hero, the status-strip chapter bar, the four Chapters in one report route and the blank-quotation landing page.
2. THE `.kiro/steering/frontend-design.md` SHALL list the Chapters in the order Cost, Architecture, Free path, Risks and assumptions.
3. THE `.kiro/steering/frontend-design.md` SHALL state that sheets S-01 to S-06 remain as sub-sections inside the Chapters.
4. THE `.kiro/steering/frontend-design.md` SHALL state that the chapter bar never writes the URL hash, and that the hash is reserved for `#select=`.
5. THE `.kiro/steering/frontend-design.md` SHALL state that the landing sample is requested only after user interaction.
6. THE `.kiro/steering/frontend-design.md` SHALL keep every existing wording rule: PKR primary, summary labels, partial-estimate notice, attribution, line status words, baseline delta and severity words.
7. THE `.kiro/steering/frontend-design.md` SHALL keep the rule that the browser does no money arithmetic, apart from the one baseline delta subtraction, and that money never animates through values the API did not send.
8. THE `.kiro/steering/frontend-design.md` SHALL keep WCAG 2.2 AA in both themes as a requirement.
9. THE `.kiro/steering/frontend-design.md` SHALL describe "known cost only" as a first-class state of the Cost hero, in which unknown values are never shown as zero.
10. THE `.kiro/steering/frontend-design.md` SHALL require every chapter status word to come from API fields only, shown as sent or as the length of an API list, with no browser-side arithmetic:
    - Cost: `costs.coverage.priced_services`, `costs.coverage.total_services` and `costs.summary.has_unknown`;
    - Architecture: `diagram.valid`, the `notices` list and `audit.components`;
    - Free path: `audit.free_tier_path`;
    - Risks and assumptions: `highest_severity`.
11. THE `.kiro/steering/frontend-design.md` SHALL state that, before any result exists, the chapter strip shows the four chapter names as plain text with the status "No result yet", and no figure, count or severity.
12. THE `.kiro/steering/frontend-design.md` SHALL require each chapter section to have a `scroll-margin-top` equal to the sticky strip's height plus any other sticky layer above it, from one shared CSS custom property, so a focused heading is never obscured (WCAG 2.2 2.4.11).
13. THE `.kiro/steering/frontend-design.md` SHALL require chapter scrolling to be instant under `prefers-reduced-motion`, and smooth only otherwise.
14. THE `.kiro/steering/frontend-design.md` SHALL require the blank quotation's dashes to be hidden from assistive technology, with one line exposed to it, "No sample loaded yet", while the quotation is blank.
15. THE field names in criterion 10 SHALL match `frontend/src/api/types.ts` and `frontend/src/api/openapi.snapshot.json`.

### Requirement 4: Font rule

**User Story:** As the Maintainer, I want one approved serif allowed under strict limits, so that the printed-quotation feel is possible without breaking the offline demo or the bundle budget.

#### Acceptance Criteria

1. THE `.kiro/steering/frontend-design.md` SHALL allow the Approved_Display_Family only for the PKR figure and Chapter titles, and system sans and monospace stacks everywhere else.
2. THE `.kiro/steering/frontend-design.md` SHALL require the Approved_Display_Family to be self-hosted as a subsetted WOFF2 file, loaded from the app's own origin, with a system serif fallback stack.
3. THE `.kiro/steering/frontend-design.md` SHALL forbid font loading from a CDN or any other origin.
4. THE `.kiro/steering/frontend-design.md` SHALL require the font file to be measured in a scratch folder outside the repository and to be at most 60 kB before it is added.
5. THE `.kiro/steering/tech-stack.md` SHALL record the Approved_Display_Family, its licence (SIL Open Font License 1.1) and the 60 kB budget.
6. THE `docs/design/DESIGN-SYSTEM.md` section 10.2 SHALL record the Approved_Display_Family, its permitted uses and its fallback stack.
7. THE `.kiro/steering/frontend-design.md` SHALL require the font subset to keep the OpenType features `tnum` (tabular figures) and `lnum` (lining figures).
8. WHEN the Source Serif 4 subset is measured, THE Stage_0 SHALL perform the measurement only in a Scratch_Folder and SHALL NOT add the font file or any font tool to the repository.
9. WHEN the Source Serif 4 subset is measured, THE Stage_0 SHALL verify that the subset WOFF2 file contains the `tnum` and `lnum` features, by reading the file's feature list, not by assuming the source has them.
10. WHEN the Source Serif 4 subset is measured, THE Stage_0 SHALL report the WOFF2 size with `tnum` and `lnum` included, and SHALL compare it with the 60 kB budget.
11. THE Stage_0 SHALL record the Font_Measurement in this spec's `design.md`.
12. IF the subset lacks `tnum` or `lnum`, or exceeds 60 kB with them included, THEN THE Font_Measurement SHALL say so, and THE Stage_0 SHALL NOT change the font rule's budget or features to fit.
13. THE `.kiro/steering/frontend-design.md` SHALL require `font-display: optional` for the Approved_Display_Family, and THE design SHALL state the reason for choosing it over `swap`.
14. THE `.kiro/steering/frontend-design.md` SHALL require a metric-tuned fallback face, declared with `local()` sources only and the `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override` descriptors, so that the PKR figure does not shift layout when the font loads or fails to load.
15. THE `.kiro/steering/frontend-design.md` SHALL require exactly one preload, for the one font file.
16. THE Font_Measurement SHALL list, as items to verify, the computed fallback overrides, the residual layout shift of the PKR figure and the single preload, each with the point at which it is verified.
17. THE Source Serif 4 entry in the approved-assets table SHALL be conditional on the Font_Measurement passing: `tnum` and `lnum` present in the subset's own feature list, the size under 60 kB with them included, and the fallback metrics computed.
18. IF any condition in 4.17 fails, THEN THE Stage_0 SHALL withdraw the Source Serif 4 entry from the approved-assets table, record why, and SHALL NOT loosen any font rule.
19. WHEN the Source Serif 4 subset is measured, THE Stage_0 SHALL run every download and install inside a Python virtual environment in the Scratch_Folder only.

### Requirement 5: Dependency adoption gate

**User Story:** As the Maintainer, I want a written adoption gate in place of the blanket rule, so that a future dependency request is judged on measured evidence.

#### Acceptance Criteria

1. THE `.kiro/steering/vibe-rules.md` SHALL replace the rule "Never add a dependency without asking" with a reference to the Adoption_Gate for `frontend/`, and SHALL keep explicit Maintainer approval for dependencies outside `frontend/`.
2. THE `.kiro/steering/tech-stack.md` SHALL contain the Adoption_Gate, starting from the text in BRAINSTORM-02.md section 7.
3. THE Adoption_Gate SHALL require written approval by the Maintainer before any new npm package, copied third-party source or bundled asset is added.
4. THE Adoption_Gate SHALL require gzip cost measured in a scratch folder outside the repository, with the entry chunk and lazy chunks reported separately.
5. THE Adoption_Gate SHALL require that every transitive package's licence is listed, and SHALL allow only OSI-approved licences for code and SIL OFL for fonts.
6. THE Adoption_Gate SHALL require that keyboard, screen-reader, axe, motion-token, reduced-motion, no-money-tween, CSP and storage rules still hold after adoption.
7. THE Adoption_Gate SHALL forbid registry installers and project initialisation for a registry.
8. THE Adoption_Gate SHALL require an exit plan that names the files the adoption touches.
9. WHERE the Stage_0 proposes rules stricter than the BRAINSTORM-02 draft, THE Proposal_Diff SHALL mark each stricter rule and give its reason.
10. THE `.kiro/steering/tech-stack.md` SHALL state that no library is approved by this spec.
11. THE `.kiro/steering/tech-stack.md` SHALL record the Motion_Trigger. Motion may be brought to the Adoption_Gate only if:
    - a `useFlipList` prototype, time-boxed to half a day, fails: in a manual check of the line-items table after filtering and after sorting, rows visibly jump, flicker or end in the wrong order in Chromium, Firefox or WebKit; or
    - a later approved design needs shared-element transitions.
12. THE Adoption_Gate SHALL require no high or critical advisories in the package's own dependency tree, checked by installing the candidate as a regular dependency in a Scratch_Folder, so that dev packages are audited too.
13. THE `.kiro/steering/tech-stack.md` SHALL record Source Serif 4 as an approved asset (a font under the SIL Open Font License) in its own dated entry, separate from package approvals.

### Requirement 6: Design documentation and stale statements

**User Story:** As a future implementer, I want the design documents to be current and truthful, so that I am not misled by outdated limits.

#### Acceptance Criteria

1. THE `docs/design/DESIGN-SYSTEM.md` SHALL describe "The Estimate" direction, the four Chapters and their order, the Cost hero's partial state, the chapter bar and the blank-quotation landing page.
2. THE `docs/design/DESIGN-SYSTEM.md` and `docs/design/DESIGN-DIRECTIONS.md` SHALL NOT contain the statement that nothing in them is implemented.
3. THE `docs/design/DESIGN-SYSTEM.md` SHALL state its implementation status accurately, distinguishing what Tasks 1 to 17 of the react-frontend spec built from what the redesign will change.
4. THE `docs/design/RESOURCE-MAP.md` SHALL NOT state a 150 ms motion limit, and SHALL refer to the motion bands in DESIGN-SYSTEM.md section 9.
5. THE `docs/design/RESOURCE-MAP.md` and `docs/design/DESIGN-SYSTEM.md` SHALL NOT present 81.9 kB as the current bundle size, and SHALL record the last measured entry size with its date and method.
6. THE `docs/design/RESOURCE-MAP.md` SHALL list Source Serif 4 as an approved asset under the font rule, and SHALL record that no library is approved.
7. THE `README.md` SHALL NOT describe the React frontend as future.
8. WHEN a stale statement is corrected, THE Stage_0 SHALL change only the lines that hold that statement.
9. THE `docs/design/DESIGN-SYSTEM.md` SHALL record the motion moments the Planned_Hooks add and their reduced-motion behaviour.

### Requirement 7: Font test policy

**User Story:** As the Maintainer, I want the font assertion to allow exactly one approved family and no CDN, so that the test still protects the offline demo.

#### Acceptance Criteria

1. THE `tokens.test.ts` font assertion SHALL allow `@font-face` rules only for the Approved_Display_Family.
2. THE `tokens.test.ts` font assertion SHALL fail when any `@font-face` rule names a family other than the Approved_Display_Family.
3. THE `tokens.test.ts` font assertion SHALL fail when any font `src` is not a relative path or the app's own origin.
4. THE `tokens.test.ts` font assertion SHALL fail when any font file format other than WOFF2 is referenced.
5. THE `tokens.test.ts` SHALL keep its existing assertions on `--font-sans` and `--font-mono` unchanged.
6. WHILE the stylesheet contains no `@font-face` rule, THE `tokens.test.ts` SHALL pass, so that the test passes before the font file is added.
7. THE `tokens.test.ts` font assertion SHALL allow fallback faces for the Approved_Display_Family only when they use `local()` sources and load no file.
8. THE `tokens.test.ts` font assertion SHALL fail when the approved face does not declare `font-display: optional`.
9. THE `tokens.test.ts` SHALL include positive cases proving that a correct approved face, alone and with its fallback face, returns no problems.

### Requirement 8: Motion audit policy (planned, not applied)

**User Story:** As the Maintainer, I want the motion-audit exceptions planned now but added only with the hook that needs them, so that the audit never allows something that does not exist yet.

#### Acceptance Criteria

1. THE Stage_0 SHALL NOT change the Motion_Audit.
2. THE `docs/design/DESIGN-SYSTEM.md` SHALL record each motion-audit exception as a Planned_Test_Change, naming the Planned_Hook it belongs to and the stage that applies it.
3. THE Planned_Test_Change for `useFlipList` SHALL record that row translations whose distance is computed at run time need no exception, because the Motion_Audit flags only literal pixel values above 8 px. THE existing literal-translation case SHALL remain its deliberate-violation coverage.
4. THE Planned_Test_Change for the Reading_Progress_Rule SHALL add a new rule, not an exception: at most one `animation-timeline` use, only in `frontend/src/styles/index.css`, animating only `transform`, and only inside `@media (prefers-reduced-motion: no-preference)` and `@supports (animation-timeline: scroll())`.
5. THE Planned_Test_Change for the chapter-strip marker SHALL record that the marker appears with an opacity crossfade over the `base` token, does not slide, and needs no exception when it is a class-based opacity transition.
6. IF the chapter-strip marker is built with a keyframe whose opacity is below 0.6, THEN its stage SHALL add a `lowOpacity` allow-list entry for that file instead.
7. THE Planned_Test_Change for each exception SHALL require a deliberate-violation case, proving that the exception fires outside its allowed file.
8. THE Planned_Test_Change for each exception SHALL be an entry in the Motion_Audit's existing allow-list form, with a file and a maximum count.
9. IF the Stage_0 finds that one exception must land in Stage 0, THEN THE design SHALL justify it, name the exact file it applies to, and present it for the Maintainer's approval as a separate change.

### Requirement 9: Approved-dependency list policy

**User Story:** As the Maintainer, I want the dependency check to point at the Adoption_Gate, so that an unapproved package fails loudly.

#### Acceptance Criteria

1. THE `dist.test.ts` approved-dependency list SHALL remain exactly `mermaid`, `react`, `react-dom` and `react-router`.
2. WHEN the runtime dependencies differ from the approved list, THE `dist.test.ts` failure message SHALL name the Adoption_Gate and the steering file that holds it.
3. THE `dist.test.ts` SHALL keep its size reporting as reported only, with no size budget enforced.

### Requirement 10: Scroll-driven animation support

**User Story:** As the Maintainer, I want the browser support of CSS scroll-driven animations verified with sources, so that the Reading_Progress_Rule is planned honestly.

#### Acceptance Criteria

1. THE `docs/design/DESIGN-SYSTEM.md` SHALL record the browser support of CSS scroll-driven animations (`animation-timeline`, `scroll()`, `view()`), with each source's URL and the date it was checked.
2. THE `docs/design/DESIGN-SYSTEM.md` SHALL state that the Reading_Progress_Rule is optional progressive enhancement, and that no information or function depends on it.
3. WHERE a browser lacks scroll-driven animation support, THE `docs/design/DESIGN-SYSTEM.md` SHALL state that the Reading_Progress_Rule is not shown and nothing else changes.

### Requirement 11: Security and structure steering

**User Story:** As the Maintainer, I want security and structure steering updated only where the new rules require it, so that the existing protections stay intact.

#### Acceptance Criteria

1. IF self-hosted fonts require a change to the stated CSP or offline rules, THEN THE `.kiro/steering/security.md` SHALL state that fonts load only from the app's own origin.
2. IF the four-chapter report route changes the documented frontend layout, THEN THE `.kiro/steering/structure.md` SHALL describe it without adding a top-level folder.
3. WHERE no change to `security.md` or `structure.md` is required, THE Stage_0 SHALL leave that file unchanged and state why.

### Requirement 12: Checkpoint

**User Story:** As the Maintainer, I want proof that Stage 0 changed no behaviour, so that I can approve the redesign's first build stage with confidence.

#### Acceptance Criteria

1. WHEN Stage_0 is complete, THE typecheck and lint SHALL pass.
2. WHEN Stage_0 is complete, THE Vitest results SHALL equal the Baseline_Results, plus only the new cases from Requirements 7 and 9. The Motion_Audit's results SHALL be unchanged.
3. WHEN Stage_0 is complete, THE Playwright default suite SHALL pass with 156 tests in 11 files.
4. WHEN Stage_0 is complete, THE `git diff --stat` SHALL list only Steering files, Direction_Docs, `PROGRESS.md`, files in `.kiro/specs/redesign-foundations/` and the Named_Tests, and SHALL NOT list the Motion_Audit.
5. THE checkpoint report SHALL list every changed test by file and by test name, and SHALL state that no test was deleted or weakened.
6. THE checkpoint SHALL NOT commit or push.
7. WHEN Stage_0 is complete, THE `frontend/package.json` and `frontend/package-lock.json` SHALL be unchanged, verified with `git diff --stat` on both files.
