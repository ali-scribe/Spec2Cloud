import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { clientError } from "../../api/errors";
import type { HealthState } from "../../hooks/useHealth";
import type { PresetsState } from "../../hooks/usePresets";
import { healthFixture } from "../../test/fixtures";
import { capturedReply } from "../../test/fixtures";
import { USERS_INPUT_ERROR } from "../ui/Slider";
import { DESCRIPTION_LABEL } from "./DescriptionField";
import {
  GEMINI_OFF_REASON,
  GENERATE_LABEL,
  GENERATING_LABEL,
  PlannerForm,
  TOO_LONG_REASON,
  WAIT_REASON,
  type PlannerFormProps,
} from "./PlannerForm";
import { PRESETS_UNAVAILABLE } from "./PresetPicker";

const READY_PRESETS: PresetsState = {
  status: "ready",
  presets: capturedReply("presets").body as Extract<PresetsState, { status: "ready" }>["presets"],
};
const CONFIGURED: HealthState = { status: "ready", health: healthFixture("health-configured") };
const NOT_CONFIGURED: HealthState = { status: "ready", health: healthFixture("health") };
const VALID = "A ride sharing web app for students.";

type Overrides = Partial<Omit<PlannerFormProps, "description" | "users" | "onDescriptionChange" | "onUsersChange">> & {
  initialDescription?: string;
};

function Harness({ initialDescription = "", ...overrides }: Overrides) {
  const [description, setDescription] = useState(initialDescription);
  const [users, setUsers] = useState(5_000);
  return (
    <PlannerForm
      presets={READY_PRESETS}
      health={CONFIGURED}
      onGenerate={vi.fn()}
      onPickPreset={vi.fn()}
      loading={false}
      waiting={false}
      currentPreset={null}
      fieldErrors={{}}
      {...overrides}
      description={description}
      onDescriptionChange={setDescription}
      users={users}
      onUsersChange={setUsers}
    />
  );
}

const generate = () => screen.getByRole("button", { name: GENERATE_LABEL });
const textarea = () => screen.getByRole("textbox", { name: DESCRIPTION_LABEL });
const numberField = () => screen.getByRole("spinbutton", { name: "Or type a number of users" });

describe("PlannerForm description", () => {
  it.each([
    ["", false],
    ["a".repeat(14), false],
    [`   ${"a".repeat(14)}   `, false],
    ["a".repeat(15), true],
    ["a".repeat(4_000), true],
    ["a".repeat(4_001), false],
  ])("Generate for %j characters is enabled: %s", (text, enabled) => {
    render(<Harness initialDescription={text} />);
    if (enabled) expect(generate()).toBeEnabled();
    else expect(generate()).toBeDisabled();
  });

  it("updates the live count and explains why Generate is off", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByText("0 / 4,000")).toBeInTheDocument();
    expect(generate()).toHaveAccessibleDescription("Enter at least 15 characters to generate (0 so far).");
    await user.type(textarea(), "Hello");
    expect(screen.getByText("5 / 4,000")).toBeInTheDocument();
    expect(generate()).toHaveAccessibleDescription("Enter at least 15 characters to generate (5 so far).");
  });

  it("shows a too-long error on the field without cutting the text", () => {
    const long = "b".repeat(4_005);
    render(<Harness initialDescription={long} />);
    expect(textarea()).toHaveValue(long);
    expect(textarea()).toHaveAttribute("aria-invalid", "true");
    expect(textarea()).toHaveAccessibleDescription(expect.stringContaining("4,005 characters"));
    expect(generate()).toHaveAccessibleDescription(TOO_LONG_REASON);
  });

  it("sends the description as typed on Generate (click or Enter on the button)", async () => {
    const onGenerate = vi.fn();
    const user = userEvent.setup();
    render(<Harness onGenerate={onGenerate} />);
    await user.type(textarea(), ` ${VALID} `);
    await user.click(generate());
    expect(onGenerate).toHaveBeenLastCalledWith(` ${VALID} `);
    generate().focus();
    await user.keyboard("{Enter}");
    expect(onGenerate).toHaveBeenCalledTimes(2);
  });

  it("shows a server message for the description on the field", () => {
    render(<Harness initialDescription={VALID} descriptionError="Describe your app in at least 15 characters." />);
    expect(textarea()).toHaveAccessibleDescription(expect.stringContaining("at least 15 characters"));
  });
});

describe("PlannerForm users", () => {
  it("starts at 5,000 users and shows the value", () => {
    render(<Harness />);
    expect(screen.getByRole("slider", { name: "Monthly users" })).toHaveAttribute("aria-valuetext", "5,000 users");
    expect(document.querySelector("[data-users-value]")).toHaveTextContent("5,000 users");
  });

  it.each(["50", "150", "100001", "2500.5", ""])("an invalid typed value %j blocks Generate and presets", async (typed) => {
    const onGenerate = vi.fn();
    const onPickPreset = vi.fn();
    const user = userEvent.setup();
    render(<Harness initialDescription={VALID} onGenerate={onGenerate} onPickPreset={onPickPreset} />);
    await user.clear(numberField());
    if (typed) await user.type(numberField(), typed);
    await user.tab();
    expect(numberField()).toHaveAttribute("aria-invalid", "true");
    expect(generate()).toBeDisabled();
    expect(generate()).toHaveAccessibleDescription(USERS_INPUT_ERROR);
    for (const card of within(screen.getByRole("region", { name: "Offline samples" })).getAllByRole("button")) {
      expect(card).toBeDisabled();
    }
    expect(onGenerate).not.toHaveBeenCalled();
    expect(onPickPreset).not.toHaveBeenCalled();
  });

  it("a valid typed value re-enables Generate", async () => {
    const user = userEvent.setup();
    render(<Harness initialDescription={VALID} />);
    await user.clear(numberField());
    await user.type(numberField(), "20000");
    expect(generate()).toBeEnabled();
    expect(screen.getByRole("slider", { name: "Monthly users" })).toHaveAttribute("aria-valuetext", "20,000 users");
  });
});

describe("PlannerForm presets", () => {
  it("lists the server's presets with the sample label and picks one by keyboard", async () => {
    const onPickPreset = vi.fn();
    const user = userEvent.setup();
    render(<Harness onPickPreset={onPickPreset} />);
    const region = screen.getByRole("region", { name: "Offline samples" });
    expect(region).toHaveTextContent("Illustrative sample, not Gemini output");
    const cards = within(region).getAllByRole("button");
    expect(cards.map((c) => c.querySelector("span")?.textContent)).toEqual([
      "Campus Carpool FYP",
      "Lahore Food Rescue",
      "E-Commerce MVP",
    ]);
    cards[1]?.focus();
    await user.keyboard("{Enter}");
    expect(onPickPreset).toHaveBeenCalledWith("Lahore Food Rescue");
  });

  it("works when Gemini is not configured: Generate off with the reason, presets on", async () => {
    const onPickPreset = vi.fn();
    const user = userEvent.setup();
    render(<Harness health={NOT_CONFIGURED} initialDescription={VALID} onPickPreset={onPickPreset} />);
    expect(generate()).toBeDisabled();
    expect(generate()).toHaveAccessibleDescription(GEMINI_OFF_REASON);
    await user.click(screen.getByRole("button", { name: /Campus Carpool FYP/ }));
    expect(onPickPreset).toHaveBeenCalledWith("Campus Carpool FYP");
  });

  it("keeps Generate usable while health is unknown", () => {
    render(<Harness health={{ status: "error", error: clientError("client_network") }} initialDescription={VALID} />);
    expect(generate()).toBeEnabled();
  });

  it.each<[string, PresetsState]>([
    ["loading", { status: "loading" }],
    ["error", { status: "error", error: clientError("client_network") }],
  ])("shows no preset cards while %s", (_name, presets) => {
    render(<Harness presets={presets} />);
    const region = screen.getByRole("region", { name: "Offline samples" });
    expect(within(region).queryAllByRole("button")).toHaveLength(0);
    if (presets.status === "error") expect(region).toHaveTextContent(PRESETS_UNAVAILABLE);
    else expect(region).toHaveAttribute("aria-busy", "true");
  });

  it("marks the preset of the shown result", () => {
    render(<Harness currentPreset="E-Commerce MVP" />);
    expect(screen.getByRole("button", { name: /E-Commerce MVP/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: /Campus Carpool FYP/ })).not.toHaveAttribute("aria-current");
  });

  it("shows a preset field error", () => {
    render(<Harness fieldErrors={{ preset: ["Unknown preset."] }} />);
    expect(screen.getByRole("region", { name: "Offline samples" })).toHaveTextContent("Unknown preset.");
  });
});

describe("PlannerForm loading and waiting", () => {
  it("disables every input while loading and labels the busy button", () => {
    const onGenerate = vi.fn();
    render(<Harness loading initialDescription={VALID} onGenerate={onGenerate} />);
    const busy = screen.getByRole("button", { name: GENERATING_LABEL });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(textarea()).toBeDisabled();
    expect(numberField()).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Monthly users" })).toBeDisabled();
    for (const card of within(screen.getByRole("region", { name: "Offline samples" })).getAllByRole("button")) {
      expect(card).toBeDisabled();
    }
  });

  it("blocks Generate during a Retry-After wait", () => {
    render(<Harness waiting initialDescription={VALID} />);
    expect(generate()).toBeDisabled();
    expect(generate()).toHaveAccessibleDescription(WAIT_REASON);
  });

  it("gives every control the minimum target and the focus token", () => {
    render(<Harness />);
    const controls = [...screen.getAllByRole("button"), textarea(), numberField()];
    for (const control of controls) expect(control).toHaveClass("min-h-6", "min-w-6", "focus-visible:outline-focus");
  });
});
