import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-content px-4 py-16 sm:px-6">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-4">
        <Link to="/">Go to the Spec2Cloud home page</Link>
      </p>
    </div>
  );
}
