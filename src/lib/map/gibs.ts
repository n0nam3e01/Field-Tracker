/**
 * NASA GIBS imagery layers (WMTS, Web Mercator). No key needed.
 * Layer names, date ranges and tile matrix sets were read from the GIBS WMTS capabilities on 2026-11-15:
 * https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml
 */

import CLEAR_DAYS from "./clearDays.json";

export type ViewMode = "map" | "satellite" | "ndvi";

const DAY_MS = 86_400_000;
/**
 * A date some days before today (UTC, YYYY-MM-DD). The newest imagery is used, so these are computed, not fixed.
 * Publishing delay varies with the time of day. Checked on 2026-11-26: MODIS true colour and NDVI had the day
 * before, HLS 2 days back. Checked on 2026-12-04: MODIS true colour the day before returned 404 (2 days back
 * worked) and NDVI 2 days back returned 404 (3 days back worked). A missing newest tile switched the map to the
 * plain view, so every layer now uses 3 days back.
 */
export const daysAgo = (n: number, now = Date.now()) => new Date(now - n * DAY_MS).toISOString().slice(0, 10);

export interface GibsLayer {
  id: string;
  title: string;
  format: "jpg" | "png";
  maxNativeZoom: number;
  /** First date with imagery (YYYY-MM-DD). */
  firstDate: string;
  /** Newest date with imagery: today minus the layer's publishing delay. */
  lastDate: string;
  sourceUrl: string;
}

export const GIBS_LAYERS: Record<Exclude<ViewMode, "map">, GibsLayer> = {
  satellite: {
    id: "MODIS_Terra_CorrectedReflectance_TrueColor",
    title: "MODIS Terra Corrected Reflectance (True Color)",
    format: "jpg",
    maxNativeZoom: 9,
    firstDate: "2000-02-24",
    // GIBS stopped publishing this layer after 2 Dec 2026 (capabilities read 2026-12-23); newer mid-seasons use VIIRS.
    lastDate: "2026-12-02",
    sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/",
  },
  ndvi: {
    id: "MODIS_Terra_NDVI_8Day",
    title: "MODIS Terra NDVI, 8-day composite",
    format: "png",
    maxNativeZoom: 9,
    firstDate: "2025-02-12",
    // Last day published, as above.
    lastDate: "2026-12-01",
    sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/",
  },
};

export function gibsTileUrl(layer: GibsLayer, date: string): string {
  return `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer.id}/default/${date}/GoogleMapsCompatible_Level${layer.maxNativeZoom}/{z}/{y}/{x}.${layer.format}`;
}

/**
 * Sharper true colour for field-scale zoom: NASA HLS (Harmonized Landsat Sentinel-2), 30 m, tiles up to level 12.
 * One day covers only the satellite passes of that day and may be cloudy, so several days around the imagery
 * date are stacked (nearest date on top) over the MODIS layer. Read from the GIBS capabilities on 2026-11-24.
 */
export const HLS_LAYERS: GibsLayer[] = [
  {
    id: "HLS_S30_Nadir_BRDF_Adjusted_Reflectance",
    title: "HLS Sentinel-2 (S30), 30 m",
    format: "png",
    maxNativeZoom: 12,
    firstDate: "2015-11-28",
    lastDate: daysAgo(3),
    sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/",
  },
  {
    id: "HLS_L30_Nadir_BRDF_Adjusted_Reflectance",
    title: "HLS Landsat 8/9 (L30), 30 m",
    format: "png",
    maxNativeZoom: 12,
    firstDate: "2013-03-22",
    lastDate: daysAgo(3),
    sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/",
  },
];
/** HLS is drawn from this zoom: below it MODIS (250 m) already shows all the detail the screen can. */
export const HLS_MIN_ZOOM = 10;
/** Day offsets from the imagery date, stacked bottom to top: the nearest day ends up on top. */
/** Two neighbouring days cover the whole area (checked for July 2026 at six places), so phones take the last two. */
const HLS_DAY_OFFSETS = [3, 1, -1, 0];

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Tile URLs for the HLS stack, bottom layer first. Dates outside a layer's coverage are skipped. */
export function hlsStack(date: string): { url: string; date: string; layer: GibsLayer }[] {
  return HLS_DAY_OFFSETS.flatMap((off) => {
    const d = addDays(date, off);
    // Four Sentinel-2 days cover the area; every extra layer adds hundreds of tiles while zooming on a phone.
    return HLS_LAYERS.slice(0, 1)
      .filter((l) => d >= l.firstDate && d <= l.lastDate)
      .map((layer) => ({ url: gibsTileUrl(layer, d), date: d, layer }));
  });
}

/** The satellite layer that follows MODIS Terra; same colours and tile grid. */
const VIIRS: GibsLayer = {
  id: "VIIRS_NOAA20_CorrectedReflectance_TrueColor",
  title: "VIIRS NOAA-20 Corrected Reflectance (True Color)",
  format: "jpg",
  maxNativeZoom: 9,
  firstDate: "2022-01-14",
  lastDate: daysAgo(3),
  sourceUrl: "https://nasa-gibs.github.io/gibs-api-docs/available-visualizations/",
};

/** The layer that covers 15 July of the season: MODIS Terra while it lasts, then VIIRS. */
export function layerFor(mode: Exclude<ViewMode, "map">, seasonYear: number): GibsLayer {
  const wanted = `${seasonYear}-${MID_SEASON}`;
  return mode === "satellite" && wanted > GIBS_LAYERS.satellite.lastDate && wanted <= VIIRS.lastDate ? VIIRS : GIBS_LAYERS[mode];
}

/** Mid-season date (15 July, our choice): the map always shows the season's fields while they grow, never snow. */
export const MID_SEASON = "07-15";

/**
 * Imagery date for a season year: the clearest summer day (or 15 July) of that year if the layer covers it,
 * otherwise of the latest year the layer covers. Returns the date and whether it fell back.
 */
function midSeason(layer: GibsLayer, year: number): string {
  // True colour shows clouds, so each year has its clearest summer day; the 8-day greenness layer needs no choice.
  const clear = layer.id === GIBS_LAYERS.satellite.id ? (CLEAR_DAYS as Record<string, string>)[year] : undefined;
  return `${year}-${clear ?? MID_SEASON}`;
}

export function imageryDate(layer: GibsLayer, seasonYear: number): { date: string; fellBack: boolean } {
  const wanted = midSeason(layer, seasonYear);
  if (wanted >= layer.firstDate && wanted <= layer.lastDate) return { date: wanted, fellBack: false };
  const lastYear = Number(layer.lastDate.slice(0, 4));
  const latest = midSeason(layer, lastYear) <= layer.lastDate ? lastYear : lastYear - 1;
  return { date: midSeason(layer, latest), fellBack: true };
}

/**
 * NDVI legend stops sampled from the GIBS MODIS_NDVI colormap
 * (https://gibs.earthdata.nasa.gov/colormaps/v1.3/MODIS_NDVI.xml, read 2026-11-15).
 * Values below 0 are transparent in that colormap.
 */
export const NDVI_STOPS: { value: number; rgb: string }[] = [
  { value: 0.1, rgb: "223,206,194" },
  { value: 0.2, rgb: "176,155,138" },
  { value: 0.3, rgb: "150,90,71" },
  { value: 0.4, rgb: "143,183,22" },
  { value: 0.5, rgb: "86,161,0" },
  { value: 0.6, rgb: "62,138,1" },
  { value: 0.7, rgb: "33,120,1" },
  { value: 0.8, rgb: "8,103,1" },
  { value: 0.9, rgb: "0,84,1" },
  { value: 1.0, rgb: "0,24,1" },
];
