/**
 * Task 17.5 live smoke test and CSP check (Requirements 1.4, 10.6, 11.4).
 * Runs only with playwright.live.config.ts, which starts the real FastAPI
 * backend (Gemini disabled) and `vite preview` of the production build.
 * Presets and costs only: no description is ever sent, so Gemini is never
 * called. Nothing is mocked except where test B and C rewrite the diagram of
 * one live audit response, to force the Mermaid renderer.
 *
 * A: the live journey without a CSP. The real server prices the plan; its USD
 *    figures must equal the captured deterministic fixtures (PKR is not
 *    compared, because the exchange rate may be live).
 * B: the same app under the strict candidate CSP (no 'unsafe-inline').
 * C: the candidate CSP plus `style-src 'self' 'unsafe-inline'`.
 * B and C add the policy as an HTTP response header on every HTML document,
 * collect every `securitypolicyviolation`, report them grouped by directive,
 * and finally run a deliberate eval(), which must be blocked.
 */
import { expect, test, type Page, type Request, type Response } from "@playwright/test";

import { loadFixture } from "./support/routes";

const PRESET = "Campus Carpool FYP";
const DESCRIPTION = "A ride sharing web app for university students in Lahore with trips and seats.";
const BASE_CSP = [
  "default-src 'self'",
  "connect-src 'self'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
];
const STRICT_CSP = BASE_CSP.join("; ");
const INLINE_STYLE_CSP = [...BASE_CSP, "style-src 'self' 'unsafe-inline'"].join("; ");

interface Violation {
  directive: string;
  blocked: string;
  source: string;
  sample: string;
}

interface Session {
  requests: Request[];
  apiResponses: Response[];
  problems: string[];
  violations: Violation[];
  /** Chrome's console messages for CSP violations, kept apart from other console errors and checked separately. */
  cspConsole: string[];
}

/** Record requests, failures, console errors and CSP violations for one page. */
async function watch(page: Page, origin: string): Promise<Session> {
  const session: Session = { requests: [], apiResponses: [], problems: [], violations: [], cspConsole: [] };
  page.on("request", (r) => session.requests.push(r));
  page.on("requestfailed", (r) => session.problems.push(`request failed: ${r.method()} ${r.url()} (${r.failure()?.errorText ?? ""})`));
  page.on("pageerror", (e) => session.problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // Chrome logs each blocked inline style as "Applying inline style violates ... Content Security Policy",
    // and each blocked eval only as the standalone line " Note that 'script-src' was not explicitly set ...".
    if (/Content Security Policy|^\s*Note that .script-src. was not explicitly set/.test(m.text())) session.cspConsole.push(m.text());
    else session.problems.push(`console error: ${m.text()}`);
  });
  page.on("response", (r) => {
    const url = new URL(r.url());
    if (url.origin !== origin) session.problems.push(`other origin: ${r.url()}`);
    if (url.pathname.startsWith("/api/")) {
      session.apiResponses.push(r);
      if (r.status() < 200 || r.status() > 299) {
        session.problems.push(`api ${r.status()}: ${url.pathname}`);
        // Printed at once, so a failure that stops the test early still shows the cause.
        console.warn(`live API answered ${r.status()} for ${r.request().method()} ${url.pathname}`);
      }
    }
  });
  await page.exposeFunction("__s2cCspViolation", (v: Violation) => {
    session.violations.push(v);
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const report = Reflect.get(window, "__s2cCspViolation") as ((v: unknown) => Promise<void>) | undefined;
      void report?.({
        directive: e.effectiveDirective,
        blocked: e.blockedURI,
        source: `${e.sourceFile}:${e.lineNumber}:${e.columnNumber}`,
        sample: e.sample,
      });
    });
  });
  return session;
}

/** Add `policy` as a Content-Security-Policy header to every HTML document the page loads. */
async function serveWithCsp(page: Page, policy: string) {
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() !== "document") return route.fallback();
    const response = await route.fetch();
    await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": policy } });
  });
}

/** Rewrite the diagram of live audit responses to 16 nodes (past the Explorer grammar), as explorer.spec.ts does. */
async function forceMermaid(page: Page) {
  await page.route(
    (url) => url.pathname === "/api/audits",
    async (route) => {
      const response = await route.fetch();
      const body = (await response.json()) as { diagram: { mermaid: string; text: string[] } };
      const lines = body.diagram.mermaid.split("\n");
      const nodes = lines.flatMap((line) => {
        const m = /^([A-Za-z]\w*)\["([^"]+)"\]$/.exec(line.trim());
        return m ? [{ id: m[1] as string, label: m[2] as string }] : [];
      });
      const extra: string[] = [];
      const text = [...body.diagram.text];
      let previous = nodes[nodes.length - 1] as { id: string; label: string };
      for (let i = nodes.length; i < 16; i += 1) {
        const source = nodes[i % nodes.length] as { id: string; label: string };
        const node = { id: `X${i}`, label: `${source.label} copy ${i}` };
        extra.push(`${node.id}["${node.label}"]`, `${previous.id} --> ${node.id}`);
        text.push(`${previous.label} \u2192 ${node.label}`);
        previous = node;
      }
      expect(nodes.length + extra.length / 2).toBe(16);
      body.diagram.mermaid = [...lines, ...extra].join("\n");
      body.diagram.text = text;
      await route.fulfill({ response, json: body });
    },
  );
}

/** The USD side of a CostResult summary: what the server priced, without the exchange rate. */
function priced(costs: unknown) {
  const summary = (costs as { summary: Record<string, unknown> }).summary;
  const lines = summary.lines as Record<string, unknown>[];
  return {
    users: summary.users,
    gross_known_usd: summary.gross_known_usd,
    net_known_usd: summary.net_known_usd,
    unknown_line_count: summary.unknown_line_count,
    has_unknown: summary.has_unknown,
    lines: lines.map((l) => ({
      pricing_key: l.pricing_key,
      quantity_monthly: l.quantity_monthly,
      free_allowance_monthly: l.free_allowance_monthly,
      paid_quantity_monthly: l.paid_quantity_monthly,
      gross_cost_usd: l.gross_cost_usd,
      net_cost_usd: l.net_cost_usd,
      status: l.status,
    })),
  };
}

const posts = (s: Session) =>
  s.requests
    .filter((r) => r.method() === "POST")
    .map((r) => `${new URL(r.url()).pathname} ${Object.keys((r.postDataJSON() as Record<string, unknown> | null) ?? {}).sort().join(",")}`);

/** Landing: live health in the header, then the user-activated sample. */
async function landing(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("banner")).toContainText("API status: Gemini not set up");
  await expect(page.getByRole("contentinfo")).toContainText("Price list last verified");
  const preview = page.getByRole("region", { name: "Try an offline sample" });
  await page.getByRole("button", { name: "Explore a sample" }).click();
  await expect(preview.locator("[data-preview-ready]")).toBeVisible();
  await expect(preview.locator("[data-title-block]")).toContainText("Illustrative sample, not Gemini output");
}

/** Reprice to 100,000 users with Enter and wait for the live answer. */
async function reprice(page: Page) {
  const results = page.getByRole("region", { name: "Results" });
  const users = page.getByRole("spinbutton", { name: "Or type a number of users" });
  const answer = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/costs");
  await users.fill("100000");
  await users.press("Enter");
  const response = await answer;
  await expect(results).toContainText("At 100,000 users \u00b7 Revision 2");
  return response;
}

function report(title: string, violations: readonly Violation[]) {
  const groups = new Map<string, Violation[]>();
  for (const v of violations) groups.set(v.directive, [...(groups.get(v.directive) ?? []), v]);
  const lines = [`CSP report, ${title}: ${violations.length} violation(s)`];
  for (const [directive, list] of groups) {
    const files = new Map<string, number>();
    for (const v of list) {
      const file = v.source.replace(/:\d+:\d+$/, "").replace(/^.*\/assets\//, "");
      files.set(file, (files.get(file) ?? 0) + 1);
    }
    lines.push(`  ${directive}: ${list.length} (${[...files].map(([f, n]) => `${f} ${n}`).join(", ")})`);
    for (const v of list.slice(0, 5)) lines.push(`    blocked=${v.blocked} source=${v.source} sample=${JSON.stringify(v.sample.slice(0, 60))}`);
  }
  console.warn(lines.join("\n"));
}

/**
 * Try eval() and new Function() as page code; both must throw. page.evaluate itself runs through
 * DevTools, which Chrome exempts from the page's CSP, so the attempt runs later from a timer, as
 * the page's own script would.
 */
async function probeEval(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    Reflect.set(window, "__s2cEvalProbe", null);
    setTimeout(() => {
      const results: string[] = [];
      for (const attempt of [() => (0, eval)("1"), () => new Function("return 1")()]) {
        try {
          attempt();
          results.push("allowed");
        } catch (error) {
          results.push(error instanceof Error ? error.name : String(error));
        }
      }
      Reflect.set(window, "__s2cEvalProbe", results);
    }, 0);
  });
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "__s2cEvalProbe") as string[] | null)).not.toBeNull();
  return page.evaluate(() => Reflect.get(window, "__s2cEvalProbe") as string[]);
}

test.describe("@live", () => {
  test("A: live journey, presets and costs priced by the real server, no Gemini @live", async ({ page, baseURL }) => {
    const origin = new URL(baseURL ?? "").origin;
    const session = await watch(page, origin);
    const audit5k = await loadFixture("audit-preset-campus-carpool-fyp");
    const costs100k = await loadFixture("costs-campus-carpool-fyp-100000");

    await landing(page);
    expect(session.requests.some((r) => /mermaid/i.test(new URL(r.url()).pathname))).toBe(false);

    const auditAnswer = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/audits" && new URL(page.url()).pathname === "/plan",
    );
    await page.getByRole("link", { name: "Open this sample in the planner" }).click();
    await expect(page).toHaveURL(/\/plan\?preset=Campus%20Carpool%20FYP$/);
    const audit = (await (await auditAnswer).json()) as { costs: unknown; source: string };
    const results = page.getByRole("region", { name: "Results" });
    await expect(results).toContainText("Illustrative sample, not Gemini output");
    expect(audit.source).toBe("sample");
    expect(priced(audit.costs)).toEqual(priced((audit5k.response.body as { costs: unknown }).costs));

    // Gemini is off on this server: Generate stays disabled for a description, and nothing is sent.
    await page.getByRole("textbox", { name: "Describe your app" }).fill(DESCRIPTION);
    await expect(page.getByRole("button", { name: "Generate" })).toBeDisabled();
    await expect(page.getByText("Gemini is not configured on the server")).toBeVisible();

    const costs = await reprice(page);
    expect(costs.status()).toBe(200);
    expect(priced(await costs.json())).toEqual(priced(costs100k.response.body));
    await expect(page.getByRole("status")).toContainText("Updated for 100,000 users");

    const health = session.apiResponses.find((r) => new URL(r.url()).pathname === "/api/health");
    expect(((await health?.json()) as { gemini_configured?: unknown } | undefined)?.gemini_configured).toBe(false);
    expect(posts(session)).toEqual([`/api/audits preset`, `/api/audits preset,users`, `/api/costs usage,users`]);
    expect(session.requests.some((r) => (r.postData() ?? "").includes("description"))).toBe(false);
    expect(
      await page.evaluate(() => ({ local: window.localStorage.length, session: window.sessionStorage.length, cookie: document.cookie })),
    ).toEqual({ local: 0, session: 0, cookie: "" });
    expect(session.problems).toEqual([]);
    expect(session.violations).toEqual([]);
    expect(session.cspConsole).toEqual([]);
  });

  for (const { name, policy } of [
    { name: "B: strict candidate CSP, no 'unsafe-inline'", policy: STRICT_CSP },
    { name: "C: candidate CSP with style-src 'self' 'unsafe-inline'", policy: INLINE_STYLE_CSP },
  ]) {
    test(`${name}: the build under the policy, with Mermaid forced @live`, async ({ page, baseURL }) => {
      const origin = new URL(baseURL ?? "").origin;
      const session = await watch(page, origin);
      await serveWithCsp(page, policy);

      // The CSP arrives as an HTTP response header on the document.
      const first = await page.goto("/");
      expect(first?.headers()["content-security-policy"]).toBe(policy);
      await landing(page);
      // The app without Mermaid (landing, header, sample preview) needs no exception to the policy.
      const beforeMermaid = [...session.violations];
      report(`${name}, before Mermaid`, beforeMermaid);
      expect(beforeMermaid).toEqual([]);

      await forceMermaid(page);
      const planner = await page.goto(`/plan?preset=${encodeURIComponent(PRESET)}`);
      expect(planner?.headers()["content-security-policy"]).toBe(policy);
      const s03 = page.getByRole("region", { name: "S-03 Architecture" });
      const drawing = s03.locator('[data-tier="mermaid"] [data-diagram="mermaid"]');
      await expect(drawing).toBeVisible({ timeout: 20_000 });
      const svg = drawing.locator("svg");
      await expect(svg).toHaveCount(1);
      expect(await svg.locator("g.node").count()).toBe(16);
      await expect(s03.locator('[data-diagram="failed"]')).toHaveCount(0);
      expect(session.requests.some((r) => /\/assets\/mermaid\.core-/.test(new URL(r.url()).pathname))).toBe(true);

      const costs = await reprice(page);
      expect(costs.status()).toBe(200);
      await page.waitForTimeout(500);

      const observed = [...session.violations];
      report(name, observed);
      console.warn(`  console CSP messages so far: ${session.cspConsole.length}\n${session.cspConsole.slice(0, 3).map((m) => `    ${m.slice(0, 200)}`).join("\n")}`);
      // Nothing in the app or in Mermaid needs eval: no eval violation before the deliberate probe.
      expect(observed.filter((v) => v.blocked === "eval")).toEqual([]);

      // A deliberate eval and new Function: both blocked, and reported as script-src violations.
      expect(await probeEval(page)).toEqual(["EvalError", "EvalError"]);
      await expect.poll(() => session.violations.length - observed.length).toBe(2);
      const probe = session.violations.slice(observed.length);
      expect(probe.map((v) => [v.directive, v.blocked])).toEqual([
        ["script-src", "eval"],
        ["script-src", "eval"],
      ]);

      expect(posts(session)).toEqual([`/api/audits preset`, `/api/audits preset,users`, `/api/costs usage,users`]);
      expect(session.problems).toEqual([]);
      // Everything the app itself needs: no script, connect, image or other violation.
      expect(observed.filter((v) => !v.directive.startsWith("style-src"))).toEqual([]);
      if (policy === INLINE_STYLE_CSP) {
        expect(observed).toEqual([]);
      } else {
        // The strict policy blocks only Mermaid's inline styles: in mermaid.core, the <style> element
        // Mermaid creates and the style attributes d3 sets while drawing; in the entry chunk, React's
        // innerHTML in DiagramView inserting the finished SVG string, whose <style> element and style
        // attributes are blocked again.
        const entry = session.requests.find((r) => /\/assets\/index-[^/]+\.js$/.test(new URL(r.url()).pathname))?.url() ?? "";
        expect(observed.length).toBeGreaterThan(0);
        for (const v of observed) {
          expect(["style-src-elem", "style-src-attr"], JSON.stringify(v)).toContain(v.directive);
          expect(v.blocked, JSON.stringify(v)).toBe("inline");
          const file = v.source.replace(/:\d+:\d+$/, "");
          expect(/\/assets\/mermaid\.core-[^/]+\.js$/.test(file) || file === entry, JSON.stringify(v)).toBe(true);
        }
        const fromEntry = observed.filter((v) => v.source.startsWith(entry)).map((v) => v.directive);
        expect(fromEntry.filter((d) => d === "style-src-elem")).toHaveLength(1);
        expect(fromEntry.filter((d) => d === "style-src-attr").length).toBeGreaterThan(0);
      }
      // Every CSP console message is one of the reported kinds: a style refusal, or the eval probe.
      console.warn(
        `  console CSP messages other than inline style (${name}):\n` +
          session.cspConsole.filter((m) => !/Applying inline style/.test(m)).map((m) => `    ${JSON.stringify(m)}`).join("\n"),
      );
      // Every CSP console message is accounted for: one per blocked inline style, and one per eval probe.
      const evalNotes = session.cspConsole.filter((m) => /^\s*Note that .script-src. was not explicitly set/.test(m));
      const styleRefusals = session.cspConsole.filter((m) => /^Applying inline style violates/.test(m));
      expect(evalNotes).toHaveLength(2);
      expect(styleRefusals).toHaveLength(observed.length);
      expect(session.cspConsole).toHaveLength(evalNotes.length + styleRefusals.length);
    });
  }
});
