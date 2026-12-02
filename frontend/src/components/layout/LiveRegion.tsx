/**
 * The app's single polite live region (Requirement 9.10). Components call
 * `useAnnounce()` to say something once: loading, an updated result or a new
 * Selection. Errors use role="alert" on their own note instead.
 */
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Announce = (message: string) => void;

const AnnounceContext = createContext<Announce | null>(null);

export function LiveRegionProvider({ children }: { children: ReactNode }) {
  const parent = useContext(AnnounceContext);
  const [message, setMessage] = useState("");
  const counter = useRef(0);

  const announce = useCallback<Announce>((next) => {
    counter.current += 1;
    // Clear first so the same words can be announced again later.
    setMessage("");
    const stamp = counter.current;
    queueMicrotask(() => {
      if (stamp === counter.current) setMessage(next);
    });
  }, []);

  // A nested provider reuses the outer region, so there is only ever one.
  if (parent) return <>{children}</>;
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-live-region="">
        {message}
      </div>
    </AnnounceContext.Provider>
  );
}

/** Announce a message once in the polite live region. Outside a provider it does nothing. */
export function useAnnounce(): Announce {
  return useContext(AnnounceContext) ?? noop;
}

function noop() {}