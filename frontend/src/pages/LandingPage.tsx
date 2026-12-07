/**
 * Landing page `/` (Requirements 2.1-2.14, 8.9, 14.2; design.md "Landing
 * page"). Sections in order: hero, Sample_Preview, "How it is made", "What
 * you get, and the honest limits". The footer (2.13) is the shared app
 * footer.
 *
 * - Hero: the product name, the 2.1 value proposition, "Start planning" (to
 *   `/plan`) and "Explore a sample", which scrolls to the Sample_Preview and
 *   focuses its first preset tab (loading it if needed). The illustration
 *   sits beside the text from 1024 px and after the actions below that.
 * - Nothing on this page requests the API at load: presets and the sample
 *   load when the Sample_Preview first scrolls into view or gets focus, and
 *   a failure shows the notice in its place while the rest still renders.
 * - No price, quota, rate or statistic appears outside the Sample_Preview.
 */
import { useState } from "react";

import { HeroIllustration } from "../components/landing/HeroIllustration";
import { HonestLimits } from "../components/landing/HonestLimits";
import { HowItIsMade } from "../components/landing/HowItIsMade";
import { PlannerLink } from "../components/landing/PlannerLink";
import { PREVIEW_ID, SamplePreview, START_PLANNING } from "../components/landing/SamplePreview";
import { Button } from "../components/ui/Button";
import { useSamplePreview } from "../hooks/useSamplePreview";

export const VALUE_PROPOSITION =
  "Describe your app. See your cloud architecture, estimated monthly bill in PKR, free deployment path, and hidden cost traps before spending a single rupee.";
export const EXPLORE_SAMPLE = "Explore a sample";

export function LandingPage() {
  const preview = useSamplePreview();
  const [focusRequest, setFocusRequest] = useState(0);

  function explore() {
    preview.activate();
    document.getElementById(PREVIEW_ID)?.scrollIntoView?.({ block: "start" });
    setFocusRequest((n) => n + 1);
  }

  return (
    <div className="mx-auto flex max-w-content flex-col gap-12 px-4 py-10 sm:px-6 lg:py-16">
      <section aria-labelledby="landing-heading" className="grid items-center gap-8 lg:grid-cols-2" data-landing-hero="">
        <div className="flex flex-col gap-4">
          <h1 id="landing-heading" className="text-display font-semibold">
            Spec2Cloud
          </h1>
          <p className="max-w-prose text-base text-text" data-value-proposition="">
            {VALUE_PROPOSITION}
          </p>
          <div className="flex flex-wrap gap-3" data-hero-actions="">
            <PlannerLink to="/plan">{START_PLANNING}</PlannerLink>
            <Button variant="secondary" onClick={explore}>
              {EXPLORE_SAMPLE}
            </Button>
          </div>
        </div>
        <HeroIllustration className="w-full max-w-xl lg:justify-self-end" />
      </section>
      <SamplePreview preview={preview} focusRequest={focusRequest} />
      <HowItIsMade />
      <HonestLimits />
    </div>
  );
}
