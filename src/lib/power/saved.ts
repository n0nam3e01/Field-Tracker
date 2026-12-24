import type { PowerSeries } from "./types";

/**
 * Weather of the farmer's own places, kept on the device (Cache Storage), so a village opened at home also opens in
 * the field without a signal, and with one only the new days are asked from NASA. Private windows may refuse storage:
 * then everything works as before, just online.
 */
const STORE = "ft-series-1";
const KEEP = 12;
const keyOf = (lat: number, lon: number) => `/saved-series/${lat.toFixed(4)},${lon.toFixed(4)}`;

export async function readSaved(lat: number, lon: number): Promise<PowerSeries | null> {
  try {
    const hit = await (await caches.open(STORE)).match(keyOf(lat, lon));
    return hit ? ((await hit.json()) as PowerSeries) : null;
  } catch {
    return null;
  }
}

export async function writeSaved(lat: number, lon: number, series: PowerSeries): Promise<void> {
  try {
    const store = await caches.open(STORE);
    const key = keyOf(lat, lon);
    await store.delete(key); // re-added last, so the oldest places are dropped first
    await store.put(key, new Response(JSON.stringify(series), { headers: { "Content-Type": "application/json" } }));
    const keys = await store.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - KEEP)).map((k) => store.delete(k)));
  } catch {
    // Storage is full or blocked: the place is simply not kept.
  }
}
