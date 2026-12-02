import { act, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { describe, expect, it } from "vitest";

import { LiveRegionProvider, useAnnounce } from "./LiveRegion";

const speaker: { announce: (message: string) => void } = { announce: () => undefined };
const announce = (message: string) => speaker.announce(message);

function Speaker() {
  const say = useAnnounce();
  useEffect(() => {
    speaker.announce = say;
  }, [say]);
  return null;
}

async function say(message: string) {
  await act(async () => {
    announce(message);
    await Promise.resolve();
  });
}

describe("LiveRegion", () => {
  it("is a single polite region, even with nested providers", () => {
    render(
      <LiveRegionProvider>
        <LiveRegionProvider>
          <Speaker />
        </LiveRegionProvider>
      </LiveRegionProvider>,
    );
    const regions = screen.getAllByRole("status");
    expect(regions).toHaveLength(1);
    expect(regions[0]).toHaveAttribute("aria-live", "polite");
    expect(regions[0]).toHaveAttribute("aria-atomic", "true");
  });

  it("announces a message once and replaces it with the next", async () => {
    render(
      <LiveRegionProvider>
        <Speaker />
      </LiveRegionProvider>,
    );
    await say("Generating your plan");
    expect(screen.getByRole("status")).toHaveTextContent(/^Generating your plan$/);
    await say("Updated for 50,000 users");
    expect(screen.getByRole("status")).toHaveTextContent(/^Updated for 50,000 users$/);
  });

  it("can announce the same words again", async () => {
    render(
      <LiveRegionProvider>
        <Speaker />
      </LiveRegionProvider>,
    );
    await say("Selected Cloud Run, 3 lines");
    act(() => {
      announce("Selected Cloud Run, 3 lines");
    });
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole("status")).toHaveTextContent("Selected Cloud Run, 3 lines");
  });

  it("does nothing outside a provider", () => {
    render(<Speaker />);
    expect(() => announce("ignored")).not.toThrow();
    expect(screen.queryByRole("status")).toBeNull();
  });
});