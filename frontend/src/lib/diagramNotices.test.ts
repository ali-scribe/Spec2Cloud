import { describe, expect, it } from "vitest";

import { auditFixture } from "../test/fixtures";
import {
  DIAGRAM_REPLACED_PREFIX,
  DIAGRAM_REPLACED_SUFFIX,
  diagramWasReplaced,
  isDiagramReplacedNotice,
} from "./diagramNotices";

// Read-only views of the Python core: the notice template and the fixed reasons.
const geminiSource = Object.values(
  import.meta.glob<string>("../../../spec2cloud/gemini.py", { eager: true, query: "?raw", import: "default" }),
)[0];
const mermaidSource = Object.values(
  import.meta.glob<string>("../../../spec2cloud/mermaid.py", { eager: true, query: "?raw", import: "default" }),
)[0];

const REASONS = [...(mermaidSource ?? "").matchAll(/return FALLBACK_DIAGRAM, False, "([^"]+)"/g)].map((m) => m[1] as string);
const notice = (reason: string) => `${DIAGRAM_REPLACED_PREFIX}${reason}${DIAGRAM_REPLACED_SUFFIX}`;

describe("diagram replacement notice contract with the Python core", () => {
  it("gemini.py still writes exactly this template", () => {
    expect(geminiSource).toBeDefined();
    expect(geminiSource).toContain(
      `f"${DIAGRAM_REPLACED_PREFIX}{reason}${DIAGRAM_REPLACED_SUFFIX}"`,
    );
  });

  it("every validate_mermaid reason produces a recognised notice", () => {
    expect(REASONS.length).toBeGreaterThanOrEqual(5);
    for (const reason of REASONS) expect(isDiagramReplacedNotice(notice(reason))).toBe(true);
  });
});

describe("diagramWasReplaced on captured API results", () => {
  it("a Gemini result whose diagram was replaced: true, although diagram.valid is true", () => {
    const result = auditFixture("audit-gemini-invalid-diagram");
    expect(result.source).toBe("gemini");
    expect(result.diagram.valid).toBe(true);
    expect(diagramWasReplaced(result.notices)).toBe(true);
  });

  it.each(["audit-gemini-success", "audit-gemini-fallback", "audit-preset-campus-carpool-fyp"])(
    "%s with a normal diagram: false",
    (name) => {
      expect(diagramWasReplaced(auditFixture(name).notices)).toBe(false);
    },
  );
});

describe("diagramWasReplaced rejects missing, unrelated and near-miss notices", () => {
  it.each<[string, string[]]>([
    ["no notices", []],
    ["unrelated notices", [
      "gemini-4-hydrogen was rate-limited or unavailable, so gemini-3.5-flash-lite was used once instead.",
      "Ignored usage lines with unknown pricing keys: made_up_key",
    ]],
    ["lower case", [notice("diagram is too large").toLowerCase()]],
    ["leading space", [` ${notice("diagram is too large")}`]],
    ["trailing space", [`${notice("diagram is too large")} `]],
    ["missing final period", [notice("diagram is too large").slice(0, -1)]],
    ["empty reason", [notice("")]],
    ["padded reason", [notice(" diagram is too large ")]],
    ["reason with a newline", [notice("diagram\nis too large")]],
    ["nested parentheses", [notice("x) and (y")]],
    ["prefix only", [DIAGRAM_REPLACED_PREFIX]],
    ["embedded in a longer notice", [`Note: ${notice("diagram is too large")}`]],
    ["prefix without the word Gemini", ["The diagram was replaced with a safe default (diagram is too large)."]],
  ])("%s: false", (_label, notices) => {
    expect(diagramWasReplaced(notices)).toBe(false);
  });

  it("true when the replacement notice sits among unrelated ones", () => {
    expect(diagramWasReplaced(["Ignored usage lines with unknown pricing keys: x", notice("diagram has no connections")])).toBe(true);
  });
});
