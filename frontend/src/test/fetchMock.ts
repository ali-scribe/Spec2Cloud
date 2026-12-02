// Test helper: replace global fetch with a recorded mock that returns one response.
import { vi } from "vitest";

export interface MockReply {
  status: number;
  body?: unknown;
  /** Raw text body; wins over `body`. */
  text?: string;
  headers?: Record<string, string>;
}

export function reply({ status, body, text, headers = {} }: MockReply): Response {
  const payload = text ?? (body === undefined ? "" : JSON.stringify(body));
  const init: ResponseInit = { status, headers };
  // Response forbids a body on 204/205/304; none of these are used by the API.
  return new Response(payload, init);
}

export function mockFetch(...replies: (MockReply | Error | DOMException)[]) {
  const fn = vi.fn<typeof fetch>();
  for (const r of replies) {
    // jsdom's DOMException is not an Error subclass, so check both.
    if (r instanceof Error || r instanceof DOMException) fn.mockRejectedValueOnce(r);
    else fn.mockResolvedValueOnce(reply(r));
  }
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** The [url, init] of call `n` with the init typed for assertions. */
export function callOf(fn: ReturnType<typeof mockFetch>, n = 0): [string, RequestInit] {
  const call = fn.mock.calls[n];
  if (!call) throw new Error(`fetch call ${n} was not made`);
  return [String(call[0]), call[1] ?? {}];
}

/** A route reply: a response, a thrown error, a promise of either, or "pending" (never answers until aborted). */
export type RouteReply = MockReply | Error | DOMException | "pending" | Promise<MockReply | Error | DOMException>;

/**
 * Replace fetch with a router keyed by "METHOD /path". A list is answered in
 * order and its last entry repeats. Aborting a request rejects it with an
 * AbortError, as the browser does. An unrouted request rejects, so a test
 * never reaches a real server.
 */
export function mockApi(routes: Record<string, RouteReply | RouteReply[]>) {
  const used = new Map<string, number>();
  const fn = vi.fn<typeof fetch>((input, init) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const key = `${method} ${new URL(String(input), "http://localhost").pathname}`;
    const entry = routes[key];
    if (entry === undefined) return Promise.reject(new Error(`unrouted request ${key}`));
    const list = Array.isArray(entry) ? entry : [entry];
    const index = used.get(key) ?? 0;
    used.set(key, index + 1);
    const chosen = list[Math.min(index, list.length - 1)] as RouteReply;
    const signal = init?.signal ?? undefined;
    return new Promise<Response>((resolve, reject) => {
      const abort = () => reject(new DOMException("The operation was aborted.", "AbortError"));
      if (signal?.aborted) return abort();
      signal?.addEventListener("abort", abort, { once: true });
      if (chosen === "pending") return;
      Promise.resolve(chosen).then((value) => {
        if (signal?.aborted) return;
        if (value instanceof Error || value instanceof DOMException) reject(value);
        else resolve(reply(value));
      });
    });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** The JSON body sent in call `n`. */
export function bodyOf(fn: { mock: { calls: unknown[][] } }, n = 0): unknown {
  const init = fn.mock.calls[n]?.[1] as RequestInit | undefined;
  if (!init) throw new Error(`fetch call ${n} was not made`);
  return JSON.parse(String(init.body));
}

/** A reply that resolves only when `release()` is called. */
export function deferred() {
  let release!: (value: MockReply | Error) => void;
  const promise = new Promise<MockReply | Error>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}
