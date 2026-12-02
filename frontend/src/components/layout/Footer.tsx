/**
 * App footer (Requirement 2.13): the estimate disclaimer, the price-list date
 * from GET /api/health when the server sent one, and the free-tier caveat.
 * The date is shown exactly as the API sent it; nothing is shown in its
 * place while it is loading or unavailable.
 */
import { useHealthState } from "../../hooks/useHealth";

export const FOOTER_ESTIMATE = "Estimates only, not a quote.";
export const FOOTER_FREE_TIER = "Free tier is not guaranteed.";
export const FOOTER_PRICE_LIST = "Price list last verified";

export function Footer() {
  const health = useHealthState();
  const verified = health.status === "ready" ? health.health.pricing_last_verified : null;
  return (
    <footer className="mt-auto border-t border-rule bg-surface">
      <div className="mx-auto flex max-w-content flex-wrap gap-x-6 gap-y-1 px-4 py-4 text-xs text-text-2 sm:px-6">
        <p>{FOOTER_ESTIMATE}</p>
        {verified ? (
          <p>
            {FOOTER_PRICE_LIST} <time className="font-mono" dateTime={verified}>{verified}</time>
          </p>
        ) : null}
        <p>{FOOTER_FREE_TIER}</p>
      </div>
    </footer>
  );
}
