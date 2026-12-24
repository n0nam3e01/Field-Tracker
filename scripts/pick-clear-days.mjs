// Picks, for each year, the least cloudy day between 25 June and 10 August over northern Kazakhstan, for the map
// picture (display only; the date is shown on the map). Reads small NASA Worldview snapshots of the same layer the
// map uses. Cloud = bright and nearly grey pixels; missing swaths = black pixels. Needs ffmpeg to decode JPEG.
// 2026 was then set by eye to 25 July: small clouds over the fields on 7 July are too fine for the previews.
// Run: node scripts/pick-clear-days.mjs 2000 2026  -> src/lib/map/clearDays.json
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [from, to] = process.argv.slice(2).map(Number);
const OUT = "src/lib/map/clearDays.json";
const layer = "MODIS_Terra_CorrectedReflectance_TrueColor";
const days = [];
for (let d = Date.UTC(2001, 5, 25); d <= Date.UTC(2001, 7, 10); d += 2 * 86_400_000) days.push(new Date(d).toISOString().slice(5, 10));

async function score(date) {
  const url = `https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&TIME=${date}&BBOX=50.5,61,55.5,73&CRS=EPSG:4326&LAYERS=${layer}&FORMAT=image/jpeg&WIDTH=120&HEIGHT=80`;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(String(r.status));
      const { stdout: px } = spawnSync("ffmpeg", ["-v", "error", "-i", "-", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { input: Buffer.from(await r.arrayBuffer()) });
      let bad = 0;
      for (let p = 0; p < px.length; p += 3) {
        const hi = Math.max(px[p], px[p + 1], px[p + 2]);
        const lo = Math.min(px[p], px[p + 1], px[p + 2]);
        if (hi < 8 || (lo > 135 && hi - lo < 45)) bad++;
      }
      return px.length ? bad / (px.length / 3) : 1;
    } catch {
      // try again
    }
  }
  return 1;
}

const out = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
for (let y = from; y <= to; y++) {
  const all = [];
  const queue = [...days];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let d; (d = queue.shift()); ) all.push([await score(`${y}-${d}`), d]);
  }));
  all.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
  // Nearly as clear (within 2 points of the best): take the day closest to 15 July, when most fields are green.
  const near = all.filter(([s]) => s <= all[0][0] + 0.02);
  const off = (d) => Math.abs(Date.parse(`2001-${d}`) - Date.parse("2001-07-15"));
  out[y] = near.sort((a, b) => off(a[1]) - off(b[1]))[0][1];
  console.log(y, all.slice(0, 3).map(([s, d]) => `${d} ${(s * 100).toFixed(0)}%`).join("  "));
}
writeFileSync(OUT, `${JSON.stringify(out, null, 1)}\n`);
