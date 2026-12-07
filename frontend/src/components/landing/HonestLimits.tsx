/**
 * "What you get, and the honest limits" (Requirement 2.5; DESIGN-SYSTEM.md
 * L4): four short items, then a ruled box of what Spec2Cloud does not do,
 * and "Start planning". No number, price, quota, rate or statistic.
 */
import { PlannerLink } from "./PlannerLink";

export const LIMITS_HEADING = "What you get, and the honest limits";
export const LIMITS_BOX_HEADING = "What Spec2Cloud does not do";

export const YOU_GET = [
  { name: "Monthly bill in PKR", text: "An estimate in rupees, with US dollars beside it, for the number of users you choose." },
  { name: "Free deployment path", text: "Which free allowances could cover you, with their eligibility and region limits." },
  { name: "Three risks", text: "The cost and security traps most likely to surprise you, each with a fix." },
  { name: "Hidden cost traps", text: "Lines without a verified price, and allowances that cannot be applied." },
] as const;

export const DOES_NOT_DO = [
  "It does not read your live cloud bill or connect to any account.",
  "It is an estimate, not a quote.",
  "Free tiers can change or end; free hosting is never guaranteed.",
] as const;

export function HonestLimits() {
  return (
    <section aria-labelledby="limits-heading" className="flex flex-col gap-4" data-landing-limits="">
      <h2 id="limits-heading" className="text-lg font-semibold">
        {LIMITS_HEADING}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {YOU_GET.map((item) => (
          <li key={item.name}>
            <p className="font-semibold">{item.name}</p>
            <p className="mt-1 text-sm text-text">{item.text}</p>
          </li>
        ))}
      </ul>
      <div className="rounded-panel border-2 border-control bg-surface-2 p-4" data-does-not-do="">
        <h3 className="font-semibold">{LIMITS_BOX_HEADING}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text">
          {DOES_NOT_DO.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <div>
        <PlannerLink to="/plan">Start planning</PlannerLink>
      </div>
    </section>
  );
}
