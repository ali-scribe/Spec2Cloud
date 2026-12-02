import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TOOLTIP_HOVER_DELAY_MS, Tooltip } from "./Tooltip";

function renderTooltip() {
  render(
    <Tooltip content="Cloud Run, CPU vCPU seconds, $4.32, paid">
      <button type="button">Cloud Run segment</button>
    </Tooltip>,
  );
  return {
    trigger: screen.getByRole("button", { name: "Cloud Run segment" }),
    tip: screen.getByRole("tooltip", { hidden: true }),
  };
}

describe("Tooltip", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps its text in the reading order and links it to the trigger", () => {
    const { trigger, tip } = renderTooltip();
    expect(tip).toHaveTextContent("Cloud Run, CPU vCPU seconds, $4.32, paid");
    expect(tip).toHaveAttribute("data-open", "false");
    expect(trigger).toHaveAccessibleDescription("Cloud Run, CPU vCPU seconds, $4.32, paid");
    expect(trigger.nextElementSibling).toBe(tip);
  });

  it("opens on focus and closes with Esc", async () => {
    const { trigger, tip } = renderTooltip();
    await userEvent.tab();
    expect(trigger).toHaveFocus();
    expect(tip).toHaveAttribute("data-open", "true");
    await userEvent.keyboard("{Escape}");
    expect(tip).toHaveAttribute("data-open", "false");
    expect(trigger).toHaveFocus();
  });

  it("opens after the hover delay and closes when the pointer leaves", () => {
    vi.useFakeTimers();
    const { trigger, tip } = renderTooltip();
    fireEvent.pointerEnter(trigger.parentElement as HTMLElement);
    expect(tip).toHaveAttribute("data-open", "false");
    act(() => {
      vi.advanceTimersByTime(TOOLTIP_HOVER_DELAY_MS);
    });
    expect(tip).toHaveAttribute("data-open", "true");
    fireEvent.pointerLeave(trigger.parentElement as HTMLElement);
    expect(tip).toHaveAttribute("data-open", "false");
  });

  it("closes on blur", async () => {
    const { tip } = renderTooltip();
    await userEvent.tab();
    await userEvent.tab();
    expect(tip).toHaveAttribute("data-open", "false");
  });
});