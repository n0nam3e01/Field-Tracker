import { parsePowerResponse } from "./parse";
import { timeLimit } from "@/lib/timeout";
import type { PowerSeries } from "./types";

/** Same start as the cached demo places, so results are comparable. */
const START = "19810101";

/** Today as YYYYMMDD (UTC). POWER returns fill values for the last 2-3 days it has not published; parse.ts cuts them. */
export function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10).replace(/-/g, "");
}

export function powerRequestUrl(lat: number, lon: number, start = START, end = todayKey()): string {
  return (
    `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,GWETROOT` +
    `&community=AG&latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&start=${start}&end=${end}&format=JSON`
  );
}

// One request per point per page visit: the POWER docs ask apps not to repeat requests for the same place.
// The shared request has no caller's AbortSignal, so one caller leaving never cancels or poisons it.
const memo = new Map<string, Promise<PowerSeries>>();

/** Local calendar date (YYYY-MM-DD), as the farmer sees it. */
function localDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Usually about 2 s; after this the farmer gets an error with a retry instead of an endless wait. */
const TIMEOUT_MS = 25_000;

function fetchOnce(url: string, label: string): Promise<PowerSeries> {
  const cached = memo.get(url);
  if (cached) return cached;
  const p = (async () => {
    let res: Response;
    try {
      res = await fetch(url, { signal: timeLimit(TIMEOUT_MS) });
    } catch {
      throw new Error("Could not reach NASA POWER. Check your internet connection and try again.");
    }
    if (!res.ok) throw new Error(`Could not load NASA POWER data for this point (HTTP ${res.status}).`);
    let raw: unknown;
    try {
      raw = await res.json();
    } catch {
      throw new Error("Could not read the NASA POWER response. Try again.");
    }
    return parsePowerResponse(raw, { id: "field", label, region: "Your field", downloaded: localDate(), requestUrl: url });
  })();
  memo.set(url, p);
  p.catch(() => memo.delete(url));
  return p;
}

/** Live NASA POWER request for a point the farmer chose (a drawn field's centre or typed coordinates). */
export function loadLiveSeries(lat: number, lon: number, label: string, signal?: AbortSignal): Promise<PowerSeries> {
  const shared = fetchOnce(powerRequestUrl(lat, lon), label);
  if (!signal) return shared;
  return new Promise<PowerSeries>((resolve, reject) => {
    const onAbort = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
    shared.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}

const DAY_MS = 86_400_000;
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

/**
 * Keeps a saved series current: asks NASA POWER only for the days after the saved file's last day, up to today,
 * and appends them. Returns the saved series unchanged when there is nothing new, or when the request fails
 * (offline demo), so the app always has data to show.
 */
export async function topUpSeries(saved: PowerSeries, signal?: AbortSignal): Promise<PowerSeries> {
  const from = nextDay(saved.end);
  const today = todayKey();
  if (from.replace(/-/g, "") > today) return saved;
  const url = powerRequestUrl(saved.lat, saved.lon, from.replace(/-/g, ""), today);
  let fresh: PowerSeries;
  try {
    const res = await fetch(url, { signal: timeLimit(TIMEOUT_MS, signal) });
    if (!res.ok) return saved;
    fresh = parsePowerResponse(await res.json(), { id: saved.id, label: saved.label, region: saved.region, downloaded: localDate(), requestUrl: url });
  } catch {
    return saved; // offline, aborted, or no new days published yet
  }
  if (fresh.start !== from) return saved; // never join with a gap
  const pad = (n: number) => Array<number | null>(n).fill(null);
  return {
    ...saved,
    end: fresh.end,
    tmax: [...saved.tmax, ...fresh.tmax],
    tmin: [...saved.tmin, ...fresh.tmin],
    prcp: [...saved.prcp, ...fresh.prcp],
    ...(saved.soil ? { soil: [...saved.soil, ...(fresh.soil ?? pad(fresh.tmax.length))] } : {}),
    liveUpdate: {
      snapshotEnd: saved.end,
      start: fresh.start,
      end: fresh.end,
      downloaded: fresh.source.downloaded,
      requestUrl: url,
      sources: fresh.source.sources,
    },
  };
}
