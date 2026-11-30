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
