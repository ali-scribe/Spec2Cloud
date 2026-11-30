import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main id="main" className="mx-auto max-w-content px-6 py-16">
      <h1 className="text-3xl font-semibold">Page not found</h1>
      <p className="mt-4">
        <Link to="/">Go to the Spec2Cloud home page</Link>
      </p>
    </main>
  );
}
