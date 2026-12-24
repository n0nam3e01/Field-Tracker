/**
 * A signal that aborts after `ms`, or earlier with `outer`. Written by hand because AbortSignal.any and
 * AbortSignal.timeout are missing in the older phone browsers many farmers have; without this the app got no data there.
 */
export function timeLimit(ms: number, outer?: AbortSignal): AbortSignal {
  const c = new AbortController();
  const stop = () => c.abort();
  const timer = setTimeout(stop, ms);
  if (outer?.aborted) stop();
  outer?.addEventListener("abort", stop, { once: true });
  c.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return c.signal;
}
