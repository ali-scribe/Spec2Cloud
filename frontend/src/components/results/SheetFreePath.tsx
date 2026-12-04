/**
 * S-04 Free path (Requirements 4.9, 15.13): one step per free_tier_path item
 * with the rows Alternative, Eligibility, Region and Limits, ending with the
 * fixed note that free allowances are not guaranteed zero-cost hosting. The
 * text is the audit's own (Gemini's for a description, the sample's for a
 * preset); nothing is added or checked here.
 */
import type { FreeTierStepView } from "../../lib/audit";
import { FREE_PATH_NOTE } from "../../lib/audit";
import { Sheet } from "./Sheet";

export const FREE_PATH_ROWS = ["Alternative", "Eligibility", "Region", "Limits"] as const;

export function SheetFreePath({ steps }: { steps: FreeTierStepView[] }) {
  return (
    <Sheet id="S-04">
      {steps.length > 0 ? (
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li key={`${step.service}-${index}`} className="border-l-2 border-rule pl-4">
              <h3 className="flex items-baseline gap-2 font-semibold">
                <span className="font-mono text-sm font-normal text-text-2">{index + 1}</span>
                <span>{step.service}</span>
              </h3>
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
                {(
                  [
                    ["Alternative", step.alternative],
                    ["Eligibility", step.eligibility],
                    ["Region", step.region],
                    ["Limits", step.limits],
                  ] as const
                ).map(([name, value]) => (
                  <div key={name} className="contents">
                    <dt className="text-text-2">{name}</dt>
                    <dd className="text-text">{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-text-2">No free-tier steps were sent with this result.</p>
      )}
      <p className="mt-4 max-w-prose border-l-2 border-warn pl-3 text-sm font-semibold text-text" data-free-path-note="">
        {FREE_PATH_NOTE}
      </p>
    </Sheet>
  );
}
