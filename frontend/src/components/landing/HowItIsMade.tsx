/**
 * "How it is made" (Requirement 2.5; DESIGN-SYSTEM.md L3): three steps in
 * one annotated strip, Describe (you), Propose (Gemini), Price (Python). An
 * ordered list with no printed step numbers; the price-list date lives in
 * the footer (decision 3=a), so this section has no digit.
 */
export const HOW_HEADING = "How it is made";

export const HOW_STEPS = [
  {
    name: "Describe",
    who: "You",
    text: "Describe your app in a few sentences, or pick one of the offline samples, and choose how many users to plan for.",
  },
  {
    name: "Propose",
    who: "Gemini",
    text: "Gemini proposes the cloud services and how much of each your app would use in a month. It never sets a price.",
  },
  {
    name: "Price",
    who: "Python",
    text: "Python prices that usage from a checked price list, applies the free allowances and shows any line it cannot price as unknown.",
  },
] as const;

export function HowItIsMade() {
  return (
    <section aria-labelledby="how-heading" className="flex flex-col gap-4" data-landing-how="">
      <h2 id="how-heading" className="text-lg font-semibold">
        {HOW_HEADING}
      </h2>
      <ol className="grid list-none gap-4 md:grid-cols-3">
        {HOW_STEPS.map((step) => (
          <li key={step.name} className="rounded-panel border border-rule bg-surface p-4">
            <p className="flex items-baseline justify-between gap-2">
              <span className="font-semibold">{step.name}</span>
              <span className="font-mono text-xs text-text-2">{step.who}</span>
            </p>
            <p className="mt-2 text-sm text-text">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
