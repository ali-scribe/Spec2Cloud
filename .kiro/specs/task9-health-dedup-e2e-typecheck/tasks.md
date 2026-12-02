# Implementation Plan

All paths are relative to `frontend/` unless noted. No dependency change, no commit, no push. Nothing outside the files named below may change. No test is removed or weakened.

- [x] 1. Issue 1: add StrictMode characterisation tests (no production code change)
  - `src/hooks/useHealth.ts` and `src/main.tsx` stay unchanged. Decision: no deduplication (design, "Decision for Issue 1").
  - **Property 1: Bug Condition** - StrictMode double mount of `useHealth`
  - Bug condition: `isBugCondition_Health(X)` where mode is development, StrictMode is on and the mount sequence is mount, unmount, mount.

  - [x] 1.1 Add the StrictMode test to `src/hooks/useHealth.test.tsx`
    - Use `renderHook(() => useHealth(), { wrapper: StrictMode })` with two mocked replies: first `health` (Gemini not configured), second `health-configured`.
    - Assert `fetch` is called exactly 2 times.
    - Assert the first call's `signal.aborted` is true and the second call's is false.
    - Assert the final state equals `{ status: "ready", health: <second reply> }`, so the aborted first reply is discarded.
    - Add a short comment: the duplicate is the development-only StrictMode check; production sends one request.
    - Do not edit any existing test in the file.
    - _Requirements: 1.1, 1.2, 2.2, 3.1, 3.3_

  - [x] 1.2 Add the StrictMode test to `src/components/layout/AppShell.test.tsx`
    - Render the same tree as `renderShell()` inside `<StrictMode>` (optional wrapper parameter on `renderShell()`, or wrap in the test). Existing calls stay unchanged.
    - Use the same two replies as in 1.1.
    - Assert the header shows "Server ready" and does not show "Gemini not set up".
    - Assert `fetch` is called exactly 2 times, the first signal is aborted and the second is not.
    - Assert the footer shows the price-list date from `pricing_last_verified`.
    - _Requirements: 1.1, 1.2, 2.2, 3.1, 3.3, 3.4_

  - [x] 1.3 Run the two test files
    - Run `npx vitest run src/hooks/useHealth.test.tsx src/components/layout/AppShell.test.tsx` from `frontend/`.
    - **EXPECTED OUTCOME**: all tests pass on the unchanged hook, including the 10 existing ones. The new tests are characterisation tests and are not expected to fail.
    - _Requirements: 2.2, 3.3, 3.4, 3.5_

- [x] 2. Issue 2: type-check the E2E files without a new dependency
  - **Property 1: Bug Condition** - E2E files covered by no TypeScript project
  - Bug condition: `isBugCondition_Typecheck(X)` where X is `playwright.config.ts`, `tests/e2e/shell.spec.ts` or `tests/e2e/support/routes.ts`.
  - **Property 2: Preservation** - `tsconfig.json`, `tsconfig.node.json`, `src` and `vite.config.ts` type-checking stay as they are.

  - [x] 2.1 Add `tsconfig.e2e.json`
    - Same strict flags as `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `skipLibCheck`, `forceConsistentCasingInFileNames`, `noEmit`, `target ES2023`, `module ESNext`, `moduleResolution bundler`, `moduleDetection force`.
    - `lib`: `["ES2023", "DOM", "DOM.Iterable"]`. `types`: `[]`. No `jsx`. No `resolveJsonModule`.
    - `include`: `["playwright.config.ts", "tests/e2e/**/*.ts"]`. No `exclude`.
    - Do not edit `tsconfig.json` or `tsconfig.node.json`.
    - _Requirements: 2.4, 2.6, 3.7_

  - [x] 2.2 Confirm the `node:fs` defect before fixing `routes.ts`
    - Run `npx tsc --noEmit -p tsconfig.e2e.json` with `routes.ts` still unchanged.
    - **EXPECTED OUTCOME**: exit non-zero with `TS2591` in `tests/e2e/support/routes.ts`. Record the output.
    - _Requirements: 1.4_

  - [x] 2.3 Replace `node:fs` in `tests/e2e/support/routes.ts`
    - Remove `import { readFileSync } from "node:fs"` and the `new URL(..., import.meta.url)` use.
    - Make `loadFixture` async, returning `Promise<CapturedFixture>`. Load with `await import(\`../fixtures/${set}/${name}.json\`, { with: { type: "json" } })` typed as `unknown`, read `.default`.
    - Add a small type guard on the fields `routes.ts` uses: `request.method` and `request.path` are strings, `response.status` is a number, `response.headers` is an object of strings, `response.body` is present. On mismatch throw an `Error` that names the fixture. No bare cast.
    - `serveFixture` awaits `loadFixture(name)`, registers the route once, still calls `route.fallback()` when the method differs, and still fulfils with the fixture's `response` `status`, `headers` and `JSON.stringify(body)`.
    - `blockApi` stays unchanged: every `/api/` request without a fixture is aborted with `connectionrefused`.
    - Do not change `playwright.config.ts` or `shell.spec.ts` unless the type check reports a genuine error; then use the smallest typed fix and never relax the project.
    - _Requirements: 1.4, 2.5, 3.6_

  - [x] 2.4 Add the project to the `typecheck` script in `package.json`
    - Append ` && tsc --noEmit -p tsconfig.e2e.json` to the `typecheck` script. Edit `scripts` only. `dependencies`, `devDependencies` and `package-lock.json` stay unchanged.
    - Run `npm run typecheck` and `npx tsc --noEmit -p tsconfig.e2e.json`.
    - **EXPECTED OUTCOME**: both exit 0 with no `TS2591`.
    - _Requirements: 2.4, 2.5, 2.6, 3.7_

  - [x] 2.5 Deliberate-error check (temporary, reverted)
    - **Property 1: Expected Behavior** - a type error in any of the three files makes `typecheck` fail.
    - For each of `playwright.config.ts`, `tests/e2e/shell.spec.ts` and `tests/e2e/support/routes.ts`, one at a time: add `const n: number = "x";`, run `npm run typecheck`, confirm a non-zero exit and an error naming that file, then revert the edit.
    - After the last revert, run `npm run typecheck` and confirm exit 0, and confirm with `git diff` that no deliberate-error line remains in any file.
    - _Requirements: 1.3, 2.4, 2.6_

- [x] 3. Checkpoint - verify everything, no commit
  - Run from `frontend/` unless noted. Report each result with its exit code and count. Do not start a long-lived server by hand; Playwright starts its own on 5174.

  - [x] 3.1 Frontend checks
    - `npm run typecheck` exits 0 (three projects).
    - `npm run lint` exits 0.
    - `npm run test` passes 933 tests in 41 files (931 plus the 2 new). No existing test edited.
    - `npm run test:e2e` passes 18 tests, and the log shows no Vite proxy errors.
    - `npm run build` exits 0.
    - **Property 2: Preservation** - all Task 9 behaviour, the `src` and `vite.config.ts` projects and the existing suites are unchanged.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

  - [x] 3.2 Python baseline
    - From the repository root, run `ids_and_hashes_t5.py` and `compare_t5.py <directory>` from `%TEMP%\spec2cloud-phase3` (directory passed as argv[1]).
    - Expect 1,800 test IDs unchanged, 1,790 passing, the same 10 known `tests/test_app.py` failures, all 94 golden tests passing and all 25 fixture hashes unchanged.
    - _Requirements: 3.8_

  - [x] 3.3 Diff hygiene and boundaries
    - `git diff --check` reports nothing.
    - `git status --short` shows only: `frontend/tsconfig.e2e.json` (new), `frontend/package.json` (the `typecheck` line only), `frontend/tests/e2e/support/routes.ts`, `frontend/src/hooks/useHealth.test.tsx`, `frontend/src/components/layout/AppShell.test.tsx` and this spec folder.
    - Diff of protected files is empty: `backend/`, `spec2cloud/`, `app.py`, `gemini_service.py`, `pricing.json`, `requirements*.txt`, `.streamlit/`, `frontend/src/styles/index.css`, `frontend/src/components/ui/`, `frontend/src/hooks/useHealth.ts`, `frontend/src/main.tsx`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/package-lock.json`.
    - `git diff frontend/package.json` shows no change to `dependencies` or `devDependencies`.
    - No commit and no push.
    - _Requirements: 2.5, 2.6, 3.5, 3.7, 3.8_
