# Task 9 Health Dedup and E2E Typecheck Bugfix Design

## Overview

Two findings from the Task 9 review, handled separately.

**Issue 1 (duplicate health request in development).** Decision: **no deduplication.** `useHealth.ts` stays unchanged. The duplicate is React StrictMode's development-only mount, unmount, remount check, and the hook already handles it correctly: the first request is aborted, its late response is discarded, and the second request decides the state. A fix would need module-level shared state, a deferred abort and a test reset hook. That costs more risk than it removes (see Hypothesized Root Cause, "Decision for Issue 1"). Instead, two tests document the StrictMode behaviour, which also closes defect 1.2 (no test evidence).

**Issue 2 (E2E files not type-checked).** Decision: **fix it, with no dependency.** Add `frontend/tsconfig.e2e.json` (strict, same flags as the other projects, `types: []`) covering `playwright.config.ts` and `tests/e2e/**/*.ts`. Add it to the `typecheck` script. In `tests/e2e/support/routes.ts`, replace `node:fs` and `import.meta.url` with a dynamic JSON import (`import(path, { with: { type: "json" } })`). I verified both halves in scratch directories under `%TEMP%` (since deleted); `frontend/` was not touched:

- Playwright 1.65.1's loader runs both static and dynamic `with { type: "json" }` imports from a `.ts` spec in an ESM package (`"type": "module"`, as in `frontend/package.json`). Both trial tests passed.
- `tsc` 6.0 type-checks the three E2E files with no errors under `types: []`. A deliberate `const n: number = "x"` in the spec made it exit 2. Re-adding `import ... from "node:fs"` reproduced `TS2591`, so the project does catch real errors.

Only `frontend/package.json` scripts change in configuration. `dependencies` and `devDependencies` do not change.

## Glossary

- **Bug_Condition (C)**: `isBugCondition_Health` (development, StrictMode, mount, unmount, mount) and `isBugCondition_Typecheck` (one of the three E2E files).
- **Property (P)**: For Issue 1, the StrictMode outcome is correct and documented by tests. For Issue 2, the three files are type-checked in strict mode and a type error fails `npm run typecheck`.
- **Preservation**: Task 9 behaviour, the `src` and `vite.config.ts` type projects, all existing tests, and the Python baseline.
- **StrictMode double mount**: React in development runs each effect, its cleanup, and the effect again once per mount. Production does not.
- **`useHealth`**: hook in `frontend/src/hooks/useHealth.ts`. One `GET /api/health` per effect run, aborted on cleanup, ignores a response once its controller is aborted.
- **`AppShell`**: `frontend/src/components/layout/AppShell.tsx`. The only caller of `useHealth()`. It shares the result through `HealthContext`.
- **`requestJson`**: `frontend/src/api/client.ts`. An aborted fetch becomes `ApiError` kind `"aborted"`.
- **E2E project**: the new `frontend/tsconfig.e2e.json`.
- **Fixture**: a captured file in `tests/e2e/fixtures/deterministic/` with shape `{capture, request:{method,path,body}, response:{status,headers,body}}`.

## Bug Details

### Bug Condition

**Issue 1.** In development, `main.tsx` renders `<StrictMode>`. React mounts `AppShell`, runs `useHealth`'s effect (request 1), runs the cleanup (`controller.abort()`), and runs the effect again (request 2). The browser logs two `GET /api/health`, and the first is cancelled. This is the behaviour React intends; it exists to expose effects without cleanup.

**Issue 2.** `tsconfig.json` includes `src`. `tsconfig.node.json` includes `vite.config.ts`. Nothing includes the three E2E files, so `typecheck`, `check` and `build` cannot fail because of them. A trial project over them found one problem: `routes.ts` imports `node:fs`, and `@types/node` is not installed (`TS2591`).

**Formal Specification:**
```
FUNCTION isBugCondition_Health(X)
  INPUT: X of type AppLoad (mode, strictModeEnabled, mountSequence)
  OUTPUT: boolean
  RETURN X.mode = "development"
     AND X.strictModeEnabled = true
     AND X.mountSequence = [mount, unmount, mount]
END FUNCTION

FUNCTION isBugCondition_Typecheck(X)
  INPUT: X of type SourceFile
  OUTPUT: boolean
  RETURN X.path IN { "playwright.config.ts",
                     "tests/e2e/shell.spec.ts",
                     "tests/e2e/support/routes.ts" }
END FUNCTION
```

### Examples

- Health: `npm run dev`, open `/`. The network log shows two `GET /api/health`; the first is cancelled and the header shows the second response.
- Health, production build: one request.
- Typecheck: add `const n: number = "x"` to `tests/e2e/shell.spec.ts`. `npm run typecheck` exits 0 today. After the fix it exits 2.
- Typecheck, `node:fs`: a Node-less project over `routes.ts` fails with `TS2591`. After the fix `routes.ts` has no Node import and the project is clean.
- Edge: a fixture name that does not exist now rejects at `import()` with a module-not-found error inside `serveFixture`. Before, `readFileSync` threw `ENOENT`. Either way the test fails loudly.

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- `useHealth` sets `{status:"ready", health}`, or `{status:"error", error}` with `client_network`, `invalid_response` or the backend kind, exactly as now.
- A real unmount aborts the request synchronously. A late response leaves state unchanged.
- Re-render sends no new request. `AppShell` calls `useHealth()` once and provides `HealthContext`.
- Production sends one request. `main.tsx` keeps `<StrictMode>`.
- `tsconfig.json` (`types: ["vite/client"]`, DOM libs, `include: ["src"]`) and `tsconfig.node.json` are not edited.
- Every `/api` request in E2E is fulfilled from the fixture's `response` block or aborted by `blockApi`.
- ESLint already lints `tests/e2e` and `playwright.config.ts` (`**/*.{ts,tsx}`, `globalIgnores` does not exclude them). No ESLint change.

**Scope:**
All inputs outside the bug condition are unaffected. For Issue 1 no source file changes, so every input is unaffected at runtime.

## Hypothesized Root Cause

### Issue 1: investigation and decision

Confirmed from the code, not hypothesised:

- `useHealth` has `useEffect(..., [])`, creates an `AbortController` per run, and aborts in cleanup. Under StrictMode this runs twice. That is the whole cause.
- `requestJson` turns the abort into `ApiError` kind `"aborted"`. The hook's rejection handler returns early when `controller.signal.aborted`, so the aborted request never sets state.
- `AppShell` is the only caller (`grep` shows `useHealth()` only there and in its tests). The header and footer read `HealthContext`.

Is dedup justified? Weighed:

| Factor | Finding |
|---|---|
| Production | One request. No user-facing effect. |
| Development cost | One extra `GET /api/health`, aborted. Health is exempt from the rate limiter, so no quota or 429 risk. |
| Correctness today | Correct. The aborted request cannot set state. |
| Mechanism needed | Module-level in-flight entry with subscriber count. The abort must be deferred to a microtask so the StrictMode remount can reattach. The entry must clear when settled. Tests need a reset export. |
| Risk of mechanism | Module-global mutable state in a hook. Real-unmount abort becomes asynchronous. The existing test `aborts the request on unmount` asserts `init.signal.aborted` synchronously right after `unmount()`, so it would have to change (a weakening, which the bug spec forbids) or the mechanism would need a second synchronous path. Late-response and error-sharing paths multiply (one fetch, several subscribers). Hot-reload and test isolation add more. |
| Architecture | Adds a cache-like layer the design explicitly does not want ("no cache beyond the in-flight request" is the ceiling, and even that is new state). |

Conclusion: the duplicate is expected development-only StrictMode behaviour. Removing it would trade a harmless dev-only aborted GET for global state and a changed abort contract. `useHealth.ts` is left unchanged (requirement 2.2). Task 9.2's "one `GET /api/health` per app load" holds for production and for the real component lifetime; under dev StrictMode the second request replaces an aborted first, and the tests below state that precisely.

### Issue 2: root cause

1. **Project coverage gap**: no `include` lists the three files.
2. **Node dependency in `routes.ts`**: `node:fs` has no types without `@types/node`. A project with `types: []` reports `TS2591`.

Checked and not a problem:

- `@playwright/test` and `playwright-core` `.d.ts` files import `child_process`, `stream`, `fs` and `zod` but contain no `/// <reference types="node" />`. With `skipLibCheck: true` (already in the other projects) the errors inside declaration files are suppressed, and the trial was clean.
- `page.evaluate` callbacks use `document`, `window`, `getComputedStyle` and `localStorage`, so the project needs the DOM lib. Playwright config and fixtures need nothing else.
- `import.meta` is only used by the old `routes.ts` line. It is removed with the change.

Alternatives for loading fixtures:

| Option | Verdict |
|---|---|
| Add `@types/node` | Forbidden (no dependency changes). |
| Static `import x from "...json" with { type: "json" }` per fixture | Works in both tools, but needs `resolveJsonModule` and one import per fixture (30 files, up to 18 KB each). Fixture names would be compile-time checked, but `serveFixture(page, name)` would become a lookup table to maintain. |
| **Dynamic `import(\`../fixtures/${set}/${name}.json\`, { with: { type: "json" } })`** | Chosen. Keeps the current `name`-based API. TypeScript types a non-literal specifier as `Promise<any>`, so no `resolveJsonModule` is needed. Verified under Playwright 1.65.1. |
| Declare a minimal `fs` module shim in a `.d.ts` | Invents a type surface for a Node API that Playwright already runs; rejected. |

The `any` from the dynamic import is narrowed by a small runtime check, not a bare cast, so a malformed fixture fails clearly.

## Correctness Properties

Property 1: Bug Condition - StrictMode health requests and E2E type safety

_For any_ input where the bug condition holds (isBugCondition returns true), the fixed system SHALL behave as follows. For an `isBugCondition_Health` load, `useHealth` ends in the state of the second request (the first request's response never sets state, the first request's signal is aborted, the second is not), and the double mount is covered by tests that assert exactly two `GET /api/health` calls. For an `isBugCondition_Typecheck` file, `npm run typecheck` SHALL check it in strict mode through the E2E project, SHALL exit non-zero when it has a type error, and SHALL need no `@types/node` or other new dependency.

**Validates: Requirements 2.2, 2.4, 2.5, 2.6**

Property 2: Preservation - Health behaviour, existing projects and test suites

_For any_ input where the bug condition does NOT hold (isBugCondition returns false), the fixed system SHALL produce the same result as the original: `useHealth` outcomes, abort on real unmount, no request on re-render, one request in production, `src` and `vite.config.ts` type-checking, 18 passing Playwright tests with API requests served only from fixtures, and the Python baseline.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8**

Requirements 2.1 and 2.3 apply only if a deduplication is implemented. They are not applicable because of the decision above.

## Fix Implementation

### Changes Required

**File**: `frontend/src/hooks/useHealth.ts`, `frontend/src/main.tsx` - **no change.**

**File**: `frontend/src/hooks/useHealth.test.tsx` (add one test)

```
it("under StrictMode sends two requests, aborts the first and keeps only the second response", async () => {
  // first reply: gemini_configured=false; second reply: gemini_configured=true
  const fetchMock = mockFetch(
    { status: 200, body: healthFixture("health") },
    { status: 200, body: healthFixture("health-configured") },
  );
  const { result } = renderHook(() => useHealth(), { wrapper: StrictMode });
  await waitFor(() => expect(result.current.status).toBe("ready"));
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(callOf(fetchMock, 0)[1].signal?.aborted).toBe(true);
  expect(callOf(fetchMock, 1)[1].signal?.aborted).toBe(false);
  expect(result.current).toEqual({ status: "ready", health: healthFixture("health-configured") });
});
```

The mock resolves the first reply even though its signal is aborted. If the hook accepted it, the state would show the first body, so the equality assertion proves the discard. A short comment states that the duplicate is the development-only StrictMode check and production sends one request.

**File**: `frontend/src/components/layout/AppShell.test.tsx` (add one test)

```
it("under StrictMode shows the second response and aborts the first request", async () => {
  // same two replies; render renderShell() wrapped in <StrictMode>
  // await screen.findByText("Server ready");
  // expect "Gemini not set up" absent; fetchMock called twice;
  // first call's signal aborted, second not; footer shows the price-list date
});
```

`renderShell()` gets an optional wrapper parameter (or the test renders `<StrictMode>` around the same tree). Existing tests keep their calls unchanged.

**File**: `frontend/tsconfig.e2e.json` (new)

Same options as `tsconfig.json` for strictness (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `skipLibCheck`, `forceConsistentCasingInFileNames`, `noEmit`, `target ES2023`, `module ESNext`, `moduleResolution bundler`, `moduleDetection force`), with:

- `"lib": ["ES2023", "DOM", "DOM.Iterable"]` for `page.evaluate` callbacks
- `"types": []` (no Node, no Vite client)
- no `jsx`
- `"include": ["playwright.config.ts", "tests/e2e/**/*.ts"]`

No `exclude`. No relaxed flag. `resolveJsonModule` is not set; it is not needed for the dynamic import (the trial passed without it).

**File**: `frontend/tests/e2e/support/routes.ts`

1. Remove `import { readFileSync } from "node:fs"` and the `import.meta.url` use.
2. `loadFixture` becomes `async` and returns `Promise<CapturedFixture>`:
   `const mod: unknown = await import(\`../fixtures/${set}/${name}.json\`, { with: { type: "json" } });` then read `.default` and check it with a small type guard (`request.method`, `request.path` strings; `response.status` number; `response.headers` object of strings; `body` present). Throw an `Error` naming the fixture on mismatch.
3. `serveFixture` awaits `loadFixture(name)`. It still registers the route once, still calls `route.fallback()` when the method differs, and still fulfils with the fixture's `status`, `headers` and `JSON.stringify(body)`.
4. `blockApi` is unchanged: every `/api/` request without a fixture is aborted with `connectionrefused`.
5. `loadFixture` is exported but only used inside `routes.ts`; the new signature breaks no caller (`grep` found none outside `routes.ts`).

**File**: `frontend/package.json` (scripts only)

```
"typecheck": "tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json && tsc --noEmit -p tsconfig.e2e.json"
```

`build` and `check` already call `typecheck`, so they pick it up. `dependencies`, `devDependencies` and `package-lock.json` do not change.

**File**: `frontend/tests/e2e/fixtures/README.md`: no change.

### Not changed

`frontend/playwright.config.ts` and `frontend/tests/e2e/shell.spec.ts` are expected to type-check as they are (the trial was clean). If the real run finds a genuine type error in them, fix the error in the file with the smallest typed change; never relax the project.

## Testing Strategy

### Validation Approach

Two phases: show the defects on the current code, then show the fix and preservation.

### Exploratory Bug Condition Checking

**Goal**: Confirm the root causes before changing anything.

**Test Plan**:

1. **StrictMode count (Issue 1)**: add the two StrictMode tests first. They pass on the current, unchanged code with `toHaveBeenCalledTimes(2)`. This confirms the duplicate is StrictMode behaviour and that the aborted first response is discarded. They are characterisation tests, not failing tests, because no code fix follows.
2. **Typecheck gap (Issue 2)**: before editing, put `const n: number = "x"` in a scratch copy of the spec (or temporarily in the spec, then revert) and run `npm run typecheck`. Expect exit 0 on unfixed code (defect 1.3).
3. **`node:fs` (Issue 2)**: create `tsconfig.e2e.json` first with the current `routes.ts`. Expect `TS2591` in `routes.ts` (defect 1.4).
4. **JSON import under Playwright (Issue 2)**: run `npm run test:e2e` after the `routes.ts` change. Already shown to work in a scratch trial.

**Expected Counterexamples**: two `GET /api/health` per StrictMode load; `typecheck` exit 0 with a real type error in an E2E file; `TS2591` on `node:fs`.

### Fix Checking

**Pseudocode:**
```
FOR ALL X WHERE isBugCondition_Typecheck(X) DO
  introduce a deliberate type error in X
  ASSERT exit_code(npm run typecheck) != 0
  revert the error
  ASSERT exit_code(npm run typecheck) = 0
END FOR

FOR ALL X WHERE isBugCondition_Health(X) DO
  result := useHealth under StrictMode
  ASSERT calls = 2 AND first.signal.aborted AND NOT second.signal.aborted
     AND result.state = state of second response
END FOR
```

Deliberate-error check: run once for each of the three files, reverting each time, and confirm `git diff` shows no leftover edit.

### Preservation Checking

**Pseudocode:**
```
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT original(X) = fixed(X)
END FOR
```

**Testing Approach**: The existing suites are the preservation oracle. They are unchanged except for the two added tests. Property-based generation adds nothing for a one-effect hook, so none is used.

**Test Cases**:
1. All 10 existing `useHealth` and `AppShell` tests pass unchanged, including the synchronous abort assertion on real unmount.
2. 18 Playwright tests pass in both viewports. The `shell.spec.ts` `afterEach` still fails on any non-200 `/api` response.
3. `src` and `vite.config.ts` still type-check; `tsconfig.json` and `tsconfig.node.json` are byte-identical.

### Unit Tests

- `useHealth` StrictMode test (new): two calls, first aborted, second live, final state from the second reply.
- `AppShell` StrictMode test (new): header "Server ready", footer date, no "Gemini not set up".
- Existing: one call and `GET` method, no request on re-render, `client_network`, `invalid_response`, abort on unmount.

### Property-Based Tests

Not used. Reason: one hook with a fixed effect, and Python baseline tests already cover pricing logic.

### Integration Tests

- Playwright `shell.spec.ts`: 18 tests across `chromium-360` and `chromium-1280`, with `serveFixture` now loading JSON through the dynamic import. They run against Vite dev, which uses StrictMode, so they also exercise the double mount end to end.

### Verification Plan

Run from `frontend/` unless noted. Report each result with its exit code and count.

1. **Baseline before editing** (record): `npm run typecheck`, `npm run lint`, `npm run test` (931 tests, 41 files), `npm run test:e2e` (18 tests), `npm run build`. Record a hash of the protected files (see item 10).
2. **Typecheck**: `npm run typecheck` exits 0. Then the three deliberate-error runs above exit non-zero. Also run `npx tsc --noEmit -p tsconfig.e2e.json` alone.
3. **Lint**: `npm run lint` exits 0 (it already covers `tests/e2e` and `playwright.config.ts`).
4. **Vitest**: `npm run test` passes 933 tests in 41 files (931 plus 2 new), no existing test edited.
5. **Playwright**: `npm run test:e2e` passes 18 tests. Playwright starts its own server on 5174; do not start a long-lived server by hand.
6. **Build**: `npm run build` exits 0 (it runs the three-project typecheck first).
7. **Python baseline**, from `%TEMP%\spec2cloud-phase3`: run `ids_and_hashes_t5.py` and `compare_t5.py <directory>` (directory passed as argv[1]). Expect 1,800 test IDs unchanged, 1,790 passing, the same 10 known `tests/test_app.py` failures, 94 golden tests passing and 25 fixture hashes unchanged.
8. **`git diff --check`** reports nothing.
9. **Changed-file list**: `git status --short` shows, relative to the pre-fix state, only `frontend/tsconfig.e2e.json` (new), `frontend/package.json` (the `typecheck` script line only), `frontend/tests/e2e/support/routes.ts`, `frontend/src/hooks/useHealth.test.tsx`, `frontend/src/components/layout/AppShell.test.tsx` and this spec folder.
10. **Protected files unchanged** (compare hashes to item 1, or `git diff` against the pre-fix state): `backend/`, `spec2cloud/`, `app.py`, `gemini_service.py`, `pricing.json`, `requirements*.txt`, `.streamlit/`, `frontend/src/styles/index.css`, `frontend/src/components/ui/`, `frontend/src/hooks/useHealth.ts`, `frontend/src/main.tsx`, `frontend/tsconfig.json`, `frontend/tsconfig.node.json`, `frontend/package-lock.json`, and the `dependencies` and `devDependencies` blocks of `package.json`.
11. No commit, no push.

### Limits and risks

- The dynamic import path relies on Playwright's loader accepting `with { type: "json" }`. It was verified on Playwright 1.65.1 and Node 24.15. A future Playwright upgrade could change this; the E2E run in the verification plan would catch it.
- The fixture guard checks only the fields `routes.ts` uses. It does not validate response bodies; the Vitest contract tests do that.
- No live StrictMode network count is added to Playwright; the Vitest tests carry that evidence.
