import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mermaid = vi.hoisted(() => ({ imported: 0 }));
vi.mock("mermaid", () => {
  mermaid.imported += 1;
  return { default: { initialize: vi.fn(), render: vi.fn() } };
});

import type { AuditResponse } from "../../api";
import { HealthContext, type HealthState } from "../../hooks/useHealth";
import { clearSamplePreviewCache, useSamplePreview } from "../../hooks/useSamplePreview";
import { buildAuditView } from "../../lib/audit";
import { recordAnimations, stubReducedMotion } from "../../test/animations";
import { mockApi, type RouteReply } from "../../test/fetchMock";
import { auditFixture, capturedReply, healthFixture } from "../../test/fixtures";
import {
  OPEN_IN_PLANNER,
  SAMPLES_UNAVAILABLE,
  SERVER_SENTENCE,
  SHOW_SAMPLE,
  START_PLANNING,
  SamplePreview,
  plannerPathFor,
} from "./SamplePreview";

const PRESETS = capturedReply("presets");
const NAMES = (PRESETS.body as { presets: { name: string }[] }).presets.map((p) => p.name);
const SAMPLE_LABEL = (PRESETS.body as { sample_label: string }).sample_label;
const FIXTURE_FOR: Record<string, string> = {
  "Campus Carpool FYP": "audit-preset-campus-carpool-fyp",
  "Lahore Food Rescue": "audit-preset-lahore-food-rescue",
  "E-Commerce MVP": "audit-preset-e-commerce-mvp",
};
const CONFIGURED: HealthState = { status: "ready", health: healthFixture("health-configured") };

function Harness() {
  const preview = useSamplePreview();
  return <SamplePreview preview={preview} />;
}

function renderPreview(audits: RouteReply | RouteReply[], presets: RouteReply = PRESETS) {
  const fetchMock = mockApi({ "GET /api/presets": presets, "POST /api/audits": audits });
  const view = render(
    <MemoryRouter>
      <HealthContext.Provider value={CONFIGURED}>
        <Harness />
      </HealthContext.Provider>
    </MemoryRouter>,
  );
  const region = () => screen.getByRole("region", { name: "Try an offline sample" });
  return { ...view, fetchMock, region };
}

async function openFirst(audits: RouteReply | RouteReply[] = capturedReply(FIXTURE_FOR[NAMES[0] as string] as string)) {
  const ctx = renderPreview(audits);
  act(() => {
    fireEvent.focus(ctx.region());
  });
  await waitFor(() => expect(ctx.region().querySelector("[data-preview-ready]")).not.toBeNull());
  return ctx;
}

beforeEach(() => {
  clearSamplePreviewCache();
  vi.stubGlobal("IntersectionObserver", undefined);
});

describe("SamplePreview loading", () => {
  it("shows only a skeleton and requests nothing until focus", async () => {
    const { fetchMock, region } = renderPreview(capturedReply("audit-preset-campus-carpool-fyp"));
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(region().querySelector("[data-skeleton]")).not.toBeNull();
    expect(region().textContent).not.toMatch(/\d/);
  });

  it("the skeleton and the loaded body share the same minimum height", async () => {
    const { region } = renderPreview(capturedReply("audit-preset-campus-carpool-fyp"));
    const skeleton = region().querySelector("[data-skeleton]") as HTMLElement;
    const size = [...skeleton.classList].find((c) => c.startsWith("min-h-"));
    expect(size).toBeDefined();
    act(() => {
      fireEvent.focus(region());
    });
    await waitFor(() => expect(region().querySelector("[data-preview-ready]")).not.toBeNull());
    expect(region().querySelector("[data-preview-ready]")).toHaveClass(size as string);
  });
});

describe("SamplePreview reveal", () => {
  it("ready content replaces the skeleton with rows fading from 0.6, 40 ms apart; none under reduced motion", async () => {
    const rec = recordAnimations();
    try {
      stubReducedMotion(false);
      const { region } = await openFirst();
      const ready = region().querySelector("[data-preview-ready]") as HTMLElement;
      const rows = rec.calls.filter((c) => c.target.parentElement === ready);
      expect(rows).toHaveLength(ready.children.length);
      rows.forEach((c, i) => {
        expect(c.keyframes[0]).toEqual({ opacity: 0.6 });
        expect(c.options).toMatchObject({ duration: 180, delay: Math.min(i, 5) * 40 });
      });
    } finally {
      rec.restore();
    }
  });

  it("reduced motion reveals at once", async () => {
    const rec = recordAnimations();
    try {
      stubReducedMotion(true);
      await openFirst();
      expect(rec.calls.filter((c) => c.target.closest("[data-preview-ready]"))).toHaveLength(0);
    } finally {
      rec.restore();
    }
  });
});

describe("SamplePreview keyboard entry", () => {
  it('Tab reaches "Show the sample", which starts loading and hands focus to the first preset tab', async () => {
    const user = userEvent.setup();
    const { fetchMock, region } = renderPreview(capturedReply("audit-preset-campus-carpool-fyp"));
    expect(fetchMock).not.toHaveBeenCalled();
    const start = within(region()).getByRole("button", { name: SHOW_SAMPLE });
    const focused: string[] = [];
    start.addEventListener("focus", () => focused.push("start"));
    await user.tab();
    // The button is the first Tab stop; focusing it starts loading and it is replaced at once.
    expect(focused).toEqual(["start"]);
    await waitFor(() => expect(document.activeElement).toHaveAttribute("role", "tab"));
    expect(document.activeElement?.textContent).toBe(NAMES[0]);
    expect(region().querySelector("[data-preview-start]")).toBeNull();
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(["/api/presets", "/api/audits"]);
  });
});

describe("SamplePreview content", () => {
  it("three preset tabs and three view tabs; the title block says it is a sample", async () => {
    const { region } = await openFirst();
    const tablists = within(region()).getAllByRole("tablist");
    expect(within(tablists[0] as HTMLElement).getAllByRole("tab").map((t) => t.textContent)).toEqual(NAMES);
    expect(within(tablists[1] as HTMLElement).getAllByRole("tab").map((t) => t.textContent)).toEqual(["Architecture", "Cost", "Risks"]);
    expect(region().querySelector("[data-title-block]")).toHaveTextContent("Illustrative sample, not Gemini output");
    expect(region().querySelector("[data-sample-label]")).toHaveTextContent(SAMPLE_LABEL);
  });

  it("every view shows only values from the API response", async () => {
    const user = userEvent.setup();
    const result: AuditResponse = auditFixture(FIXTURE_FOR[NAMES[0] as string] as string);
    const { region } = await openFirst();
    for (const c of result.audit.components) expect(region()).toHaveTextContent(c.name);
    const connections = [...region().querySelectorAll("[data-connection-list] li")].map((li) => li.textContent);
    expect(connections).toEqual(result.diagram.text);

    await user.click(within(region()).getByRole("tab", { name: "Cost" }));
    const view = buildAuditView(result);
    expect(region().querySelector("[data-preview-pkr]")).toHaveTextContent(view.costs.pkr);
    expect(region()).toHaveTextContent(view.costs.label);
    expect(region().querySelector("[data-composition]")).not.toBeNull();

    await user.click(within(region()).getByRole("tab", { name: "Risks" }));
    for (const r of result.audit.risks) expect(region()).toHaveTextContent(r.title);
    expect(region().querySelector("[data-risks-preview]")).not.toBeNull();
    expect(region().querySelector('[data-sheet="S-05"]')).toBeNull();
  });

  it("switching preset loads that preset with {preset}", async () => {
    const user = userEvent.setup();
    const second = NAMES[1] as string;
    const { region, fetchMock } = await openFirst([
      capturedReply(FIXTURE_FOR[NAMES[0] as string] as string),
      capturedReply(FIXTURE_FOR[second] as string),
    ]);
    await user.click(within(region()).getByRole("tab", { name: second }));
    await waitFor(() => expect(region().querySelector("[data-title-block]")).toHaveTextContent(auditFixture(FIXTURE_FOR[second] as string).audit.project_name));
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(String(init?.body)));
    expect(posts).toEqual([{ preset: NAMES[0] }, { preset: second }]);
  });

  it('"Open this sample in the planner" links to /plan?preset=<name>', async () => {
    const { region } = await openFirst();
    const link = within(region()).getByRole("link", { name: OPEN_IN_PLANNER });
    expect(link).toHaveAttribute("href", plannerPathFor(NAMES[0] as string));
    expect(plannerPathFor("Campus Carpool FYP")).toBe("/plan?preset=Campus%20Carpool%20FYP");
  });

  it("never imports Mermaid and never renders a diagram drawing", async () => {
    const before = mermaid.imported;
    const { region } = await openFirst();
    await act(async () => {});
    expect(mermaid.imported).toBe(before);
    expect(mermaid.imported).toBe(0);
    expect(region().querySelector("[data-explorer], [data-tier], svg[data-mermaid-svg]")).toBeNull();
  });
});

describe("SamplePreview failure", () => {
  it.each<[string, RouteReply, RouteReply]>([
    ["presets unreachable", capturedReply("audit-preset-campus-carpool-fyp"), new TypeError("Failed to fetch")],
    ["audit server error", capturedReply("error-500-unknown"), PRESETS],
    ["audit unreachable", new TypeError("Failed to fetch"), PRESETS],
  ])("%s: the hero, the server sentence and Start planning, with no money", async (_label, audits, presets) => {
    const { region } = renderPreview(audits, presets);
    act(() => {
      fireEvent.focus(region());
    });
    await waitFor(() => expect(region().querySelector("[data-preview-failure]")).not.toBeNull());
    expect(region()).toHaveTextContent(SAMPLES_UNAVAILABLE);
    expect(region()).toHaveTextContent(SERVER_SENTENCE);
    expect(within(region()).getByRole("link", { name: START_PLANNING })).toHaveAttribute("href", "/plan");
    expect(region().querySelector("[data-hero-illustration]")).not.toBeNull();
    // The product name "Spec2Cloud" is the only digit allowed.
    expect((region().textContent ?? "").replaceAll("Spec2Cloud", "")).not.toMatch(/Rs\.|\$|PKR|USD|\d/);
  });
});
