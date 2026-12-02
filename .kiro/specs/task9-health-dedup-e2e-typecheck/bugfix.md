# Bugfix Requirements Document

## Introduction

Two defects were found in the final review of Task 9 (App Shell, Theme and API Status) in the React app in `frontend/`. Task 9 itself is complete and passes all checks. This spec does not reopen or redesign it.

**Issue 1: duplicate health requests in development.** `useHealth()` (`frontend/src/hooks/useHealth.ts`) calls `getHealth({ signal })` in a `useEffect` with an empty dependency array and aborts in the cleanup. `frontend/src/main.tsx` renders the app inside `<StrictMode>`. In development, StrictMode mounts, unmounts and remounts effects. The browser therefore sends two `GET /api/health` requests and aborts the first. Production sends one. `design.md` (Hooks) and Task 9.2 require one `GET /api/health` per app load, aborted on unmount. The investigation must decide whether this is only expected development-time StrictMode behaviour or a real inefficiency. A minimal fix is wanted only if it is justified, without a state library, a new dependency or a cache. If the fix adds complexity or risk that is not justified, the code stays unchanged and the reason is documented.

**Issue 2: Playwright E2E TypeScript files are not type-checked.** `npm run typecheck` runs `tsc --noEmit -p tsconfig.json && tsc --noEmit -p tsconfig.node.json`. The first project includes only `src`. The second includes only `vite.config.ts`. These files are covered by no project:

- `frontend/playwright.config.ts`
- `frontend/tests/e2e/shell.spec.ts`
- `frontend/tests/e2e/support/routes.ts`

A trial project over those files reported one error: `tests/e2e/support/routes.ts(6,30): error TS2591: Cannot find name 'node:fs'`. `routes.ts` imports `readFileSync` from `node:fs` and builds fixture URLs with `new URL(..., import.meta.url)`. `@types/node` is not installed. All other code in those files type-checked. Type errors in the E2E code can therefore go unnoticed, and `npm run build` runs `typecheck` first, so any new typecheck project also affects the build.

**Boundaries.**

- Only these two issues are in scope.
- No change to the backend, the API contract, Streamlit, design tokens, UI components or unrelated tests.
- No architecture change.
- No tests removed or weakened.
- No dependency added, including `@types/node`. Only the scripts in `frontend/package.json` may be edited.
- No commit or push.
- All Task 9 behaviour is preserved.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the app loads in development with `<StrictMode>` THEN the system sends two `GET /api/health` requests, one from the first effect run and one from the remount, and aborts the first.

1.2 WHEN the app loads in development and no deduplication exists THEN the system gives no automated test evidence that `useHealth` and `AppShell` send one health request under a StrictMode double mount. The existing tests render without `StrictMode` and so cannot show the duplicate.

1.3 WHEN `npm run typecheck` runs THEN the system does not type-check `frontend/playwright.config.ts`, `frontend/tests/e2e/shell.spec.ts` or `frontend/tests/e2e/support/routes.ts`, so type errors in them pass `npm run typecheck`, `npm run check` and `npm run build` unnoticed.

1.4 WHEN the E2E files are type-checked with a Node-less configuration THEN the system fails with `TS2591: Cannot find name 'node:fs'` in `tests/e2e/support/routes.ts`, because `routes.ts` depends on the `node:fs` module and `@types/node` is not installed.

### Expected Behavior (Correct)

2.1 WHEN the app loads in development with `<StrictMode>` THEN the system SHALL send at most one `GET /api/health` for that load, if the investigation shows a deduplication is justified. The first effect run and the StrictMode remount SHALL share one in-flight request. The mechanism SHALL stay inside the current architecture: no global state library, no new dependency, no cache beyond the in-flight request, and no retry loop. StrictMode SHALL NOT be removed, disabled or weakened.

2.2 WHEN the investigation finds that deduplication adds complexity or risk that is not justified THEN the system SHALL leave `useHealth.ts` unchanged, and the final report SHALL state why the duplicate is accepted as development-only StrictMode behaviour.

2.3 WHEN a health deduplication is implemented THEN the system SHALL add or update tests showing all of the following:

- (a) one `GET /api/health` under a StrictMode double mount;
- (b) a real unmount aborts the request;
- (c) a network error still gives `client_network` and a malformed body still gives `invalid_response`;
- (d) a later, separate mount sends a new request instead of reusing a settled result.

2.4 WHEN `npm run typecheck` runs THEN the system SHALL type-check `playwright.config.ts`, `tests/e2e/shell.spec.ts` and `tests/e2e/support/routes.ts` in strict mode, through a separate TypeScript project added to the `typecheck` script, and a type error in any of them SHALL make `typecheck` fail with a non-zero exit code.

2.5 WHEN the E2E project is type-checked THEN the system SHALL NOT need `@types/node` or any other new dependency. `routes.ts` SHALL load fixtures without `node:fs`, using only APIs that the installed TypeScript and `@playwright/test` types actually provide. The fixture's `response` block SHALL still be sent as captured. If the installed tools make this impossible, the system SHALL leave the E2E setup unchanged and the final report SHALL document the exact limitation.

2.6 WHEN the E2E typecheck is added THEN the system SHALL NOT weaken strictness, SHALL NOT exclude problematic files to pass, and SHALL NOT change dependencies. `npm run build` SHALL still run `typecheck` first and SHALL succeed.

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the health request succeeds THEN the system SHALL CONTINUE TO set `{ status: "ready", health }`, so the header shows "Server ready" or "Gemini not set up" and the footer shows the price-list date from `pricing_last_verified`.

3.2 WHEN the health request fails with a network error, an invalid body, or a server error THEN the system SHALL CONTINUE TO set `{ status: "error", error }` with the same error codes, so the header shows "Server unreachable" or "Server error". While the request runs, the header SHALL CONTINUE TO show "Checking server".

3.3 WHEN `AppShell` unmounts for real THEN the system SHALL CONTINUE TO abort the in-flight health request, and a late response SHALL CONTINUE TO leave the state unchanged.

3.4 WHEN a component re-renders without remounting THEN the system SHALL CONTINUE TO send no new health request. `AppShell` SHALL CONTINUE TO call `useHealth()` once and share the result through `HealthContext`.

3.5 WHEN the app runs in production THEN the system SHALL CONTINUE TO send one `GET /api/health` per app load, and `src/main.tsx` SHALL CONTINUE TO render inside `<StrictMode>`.

3.6 WHEN the Vitest suite runs THEN the system SHALL CONTINUE TO pass all 931 tests in 41 files, except for tests added by this fix. WHEN Playwright runs THEN it SHALL CONTINUE TO pass all 18 tests in Chromium at 360 px and 1280 px, with API requests served only from the captured fixtures and every other `/api` request aborted.

3.7 WHEN `npm run typecheck`, `npm run lint` and `npm run build` run THEN the system SHALL CONTINUE TO type-check `src` and `vite.config.ts` with the current strictness. The `src` project SHALL CONTINUE TO use `types: ["vite/client"]` and the DOM libraries.

3.8 WHEN the Python regression suite runs THEN the system SHALL CONTINUE TO match the baseline: 1,800 test IDs unchanged, 1,790 passing, the same 10 known `tests/test_app.py` failures, all 94 golden tests passing and all 25 fixture hashes unchanged. No backend, API contract, Streamlit, design token, UI component or dependency file SHALL change, and `git diff --check` SHALL report nothing.

## Bug Condition

```pascal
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

```pascal
// Property: Fix Checking - Health requests (only if deduplication is justified)
FOR ALL X WHERE isBugCondition_Health(X) DO
  result ← useHealth'(X)
  ASSERT count(GET /api/health in result) <= 1
     AND result.state IN { ready, error }  // same outcome as before
END FOR

// Property: Fix Checking - E2E type safety
FOR ALL X WHERE isBugCondition_Typecheck(X) DO
  result ← typecheck'(X)
  ASSERT X IS checked in strict mode
     AND (X has a type error IMPLIES exit_code(result) != 0)
     AND no new dependency
END FOR

// Property: Preservation Checking
FOR ALL X WHERE NOT isBugCondition_Health(X) DO
  ASSERT useHealth(X) = useHealth'(X)   // production, rerender, real unmount, errors
END FOR

FOR ALL X WHERE NOT isBugCondition_Typecheck(X) DO
  ASSERT typecheck(X) = typecheck'(X)   // src and vite.config.ts unchanged
END FOR
```

**Counterexamples.**

- Health: `npm run dev`, then open `/`. The network log shows two `GET /api/health`, and the first is cancelled.
- Typecheck: introduce a deliberate type error in `tests/e2e/shell.spec.ts`. `npm run typecheck` still exits 0.
