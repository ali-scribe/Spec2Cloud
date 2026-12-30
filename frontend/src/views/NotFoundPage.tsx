import { ArrowLeft, Compass } from "lucide-react";
import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--accent-emerald)]">
        <Compass className="h-7 w-7" />
      </div>
      <h1 className="mt-6 text-3xl font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        Page not found (404)
      </h1>
      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        This URL does not match any Spec2Cloud view. Go back to the overview or open the planner.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          to="/"
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to overview
        </Link>
        <Link
          to="/plan"
          className="btn-primary inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-medium"
        >
          Open planner
        </Link>
      </div>
    </div>
  );
}
