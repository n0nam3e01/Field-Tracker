"use client";

import { THEME_EVENT } from "@/lib/theme";
import { useLang } from "@/lib/i18n/lang";
import { placeLabel } from "@/lib/i18n/format";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection } from "geojson";
import { memo, Fragment, useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, GeoJSON, MapContainer, Pane, Polygon, Polyline, TileLayer, Tooltip, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import { MIN_DRAW_ZOOM, type LatLon } from "@/lib/map/geo";
import { mapInsets, WIDE } from "@/lib/map/layout";
import { HLS_MIN_ZOOM, type ViewMode } from "@/lib/map/gibs";
import type { DemoPoint } from "@/lib/power/types";
import basemap from "@/data/basemap.json";
import styles from "./PointMap.module.css";

// Local basemap: Natural Earth borders (public domain), clipped to this area at build time; it works offline.
// The Satellite and NDVI views add NASA GIBS imagery tiles, which need the internet.
const BASEMAP = basemap as unknown as FeatureCollection;
const BOUNDS: [[number, number], [number, number]] = [[40, 40], [64, 95]];
const WIDE_BOUNDS: [[number, number], [number, number]] = [[30, 0], [72, 135]];
const INITIAL_BOUNDS: [[number, number], [number, number]] = [[50.5, 62.5], [55.5, 76]];
/** The 4 demo points with a small margin; the full-screen layout fits these into the strip between panels. */
const POINTS_BOUNDS: [[number, number], [number, number]] = [[50.9, 63.3], [55.1, 71.7]];

/** Borders are filled on the plain map; over satellite or NDVI imagery they are outlines only. */
const featureStyle = (imagery: boolean) => (f?: Feature) => {
  const kind = f?.properties?.kind;
  const name = f?.properties?.name;
  if (kind === "country") {
    // Over imagery only Kazakhstan is outlined: it lies fully inside the clipped basemap, so no clip edges show.
    if (imagery) return name === "Kazakhstan" ? { className: styles.borderOnImagery, weight: 1.5, fillOpacity: 0 } : { stroke: false, fill: false };
    return { className: name === "Kazakhstan" ? styles.kaz : styles.other, weight: 1.5 };
  }
  return { className: imagery ? styles.provinceOnImagery : styles.provinceLine, weight: 0.8, dashArray: "3 3" };
};

/** A tap closer than this to the previous corner (in screen px) is a double tap, not a new corner. */
const SAME_CORNER_PX = 8;

/** Collects map clicks as field corners while drawing, and reports the zoom level. */
function DrawClicks({
  drawing,
  draft,
  onAddCorner,
  onZoom,
}: {
  drawing: boolean;
  draft: LatLon[];
  onAddCorner: (p: LatLon) => void;
  onZoom: (z: number) => void;
}) {
  const map = useMapEvents({
    click(e) {
      if (!drawing) return;
      if (map.getZoom() < MIN_DRAW_ZOOM) {
        // Too far out to outline a field: the tap goes there instead of being ignored.
        map.setView(e.latlng, Math.min(map.getZoom() + 3, MIN_DRAW_ZOOM), { animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches });
        return;
      }
      const last = draft[draft.length - 1];
      if (last && map.latLngToContainerPoint(last).distanceTo(e.containerPoint) < SAME_CORNER_PX) return;
      onAddCorner([e.latlng.lat, e.latlng.lng]);
    },
    zoomend() {
      onZoom(map.getZoom());
    },
  });
  useEffect(() => {
    onZoom(map.getZoom());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- report the starting zoom once
  }, [map]);
  useEffect(() => {
    map.getContainer().style.cursor = drawing ? "crosshair" : "";
    if (drawing) map.doubleClickZoom.disable();
    else map.doubleClickZoom.enable();
  }, [map, drawing]);
  return null;
}

/**
 * Wheel zoom only when the map fills the screen behind floating panels (from 1024px). Below that the map sits in
 * the page, and a wheel over it must scroll the page, not zoom the map; the +/- buttons and pinch still zoom.
 */
function WheelZoomWhenFullScreen() {
  const map = useMap();
  useEffect(() => {
    const sync = () => {
      if (mapInsets(window.innerWidth).left > 0) map.scrollWheelZoom.enable();
      else map.scrollWheelZoom.disable();
    };
    // A trackpad pinch arrives as a wheel event with ctrlKey; it keeps zooming the map (not the page) when wheel
    // zoom is off. A plain wheel still scrolls the page.
    const box = map.getContainer();
    let pinch = 0;
    const onPinch = (e: WheelEvent) => {
      if (!e.ctrlKey || map.scrollWheelZoom.enabled()) return;
      e.preventDefault();
      // Pinch steps are far smaller than the map's half-level zoom steps: add them up, zoom when a step is reached.
      pinch -= e.deltaY * 0.01;
      const step = Math.trunc(pinch / 0.5) * 0.5;
      if (!step) return;
      pinch -= step;
      map.setZoomAround(map.mouseEventToContainerPoint(e), map.getZoom() + step, { animate: false });
    };
    sync();
    window.addEventListener("resize", sync);
    box.addEventListener("wheel", onPinch, { passive: false });
    return () => {
      window.removeEventListener("resize", sync);
      box.removeEventListener("wheel", onPinch);
    };
  }, [map]);
  return null;
}

/** The map changes size when drawing starts on a phone; without this the new part stays grey. */
function FollowSize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

/** Brings a chosen town into the free part of the map, close enough to see its land. */
function FocusTown({ town }: { town: DemoPoint | null }) {
  const map = useMap();
  const id = town?.id;
  useEffect(() => {
    if (!town) return;
    const inset = mapInsets(window.innerWidth);
    const d = 0.45;
    map.fitBounds([[town.lat - d, town.lon - d * 1.6], [town.lat + d, town.lon + d * 1.6]], { paddingTopLeft: [inset.left + 16, 80], paddingBottomRight: [inset.right + 16, 40], maxZoom: 9, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per chosen town
  }, [map, id]);
  return null;
}

/** Moves the map to a finished field (or a typed point) once, so the farmer sees it. */
function FitField({ ring, center }: { ring: LatLon[] | null; center: LatLon | null }) {
  const map = useMap();
  const key = (ring?.map((p) => p.join(",")).join(";") ?? "") + "|" + (center?.join(",") ?? "");
  useEffect(() => {
    const inset = mapInsets(window.innerWidth);
    if (ring && ring.length >= 3)
      map.fitBounds(ring, { paddingTopLeft: [inset.left + 24, 24], paddingBottomRight: [inset.right + 24, 24], maxZoom: 12 });
    else if (center) map.setView(center, Math.max(map.getZoom(), 9));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the field itself changes
  }, [map, key]);
  return null;
}

/**
 * Leaflet makes markers with tooltips focusable, but they cannot be activated from the keyboard.
 * The place list in the panel offers the same choice, so markers are taken out of the tab order.
 */
function UnfocusableMarkers({ version }: { version: string }) {
  const map = useMap();
  useEffect(() => {
    map.getContainer().querySelectorAll(".leaflet-interactive").forEach((el) => {
      el.setAttribute("tabindex", "-1");
      el.setAttribute("aria-hidden", "true");
    });
  }, [map, version]);
  return null;
}

/** Labels that prefer the left side, so they do not cover a neighbouring marker (Kostanay is the westmost point). */
const LABEL_LEFT = new Set(["kostanay"]);
/** Space a left-side label needs between the map edge and the marker, in px. */
const LEFT_LABEL_ROOM = 130;

type Side = "left" | "right" | "below";

/**
 * Picks a label side per point from the marker's position in the map: left where the label fits,
 * otherwise below and to the right of the marker, clear of the neighbouring markers. Re-evaluated when the map is resized, moved or zoomed.
 */
function useLabelSides(points: DemoPoint[]): Record<string, Side> {
  const map = useMap();
  const pointsRef = useRef(points);
  useEffect(() => {
    pointsRef.current = points;
  });
  const compute = (pts: DemoPoint[]) =>
    Object.fromEntries(
      pts.map((p) => {
        if (!LABEL_LEFT.has(p.id)) return [p.id, "right" as Side];
        // Measured from the left edge of the visible map (the left panel covers the map from 1024px).
        const x = map.latLngToContainerPoint([p.lat, p.lon]).x - mapInsets(window.innerWidth).left;
        // On phones the zoom buttons stand at the left edge.
        const room = LEFT_LABEL_ROOM + (window.innerWidth < WIDE ? 70 : 0);
        return [p.id, (x >= room ? "left" : "below") as Side];
      }),
    );
  const [sides, setSides] = useState<Record<string, Side>>(() => compute(points));
  // Subscribe once per map; keep the previous object when no side changed, so markers do not re-render.
  useEffect(() => {
    const update = () =>
      setSides((prev) => {
        const next = compute(pointsRef.current);
        return Object.keys(next).every((k) => prev[k] === next[k]) ? prev : next;
      });
    map.on("resize moveend zoomend", update);
    return () => {
      map.off("resize moveend zoomend", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- compute reads only the map and the points ref
  }, [map]);
  return sides;
}

const OFFSET: Record<Side, [number, number]> = { left: [-10, 0], right: [10, 0], below: [0, 30] };
// "below" is drawn as a right-side tooltip shifted down, so it starts at the marker instead of centring on it.
const DIRECTION: Record<Side, "left" | "right"> = { left: "left", right: "right", below: "right" };

function Markers({
  points,
  selected,
  onSelect,
  ink,
  accent,
  surface,
}: Props & { ink: string; accent: string; surface: string }) {
  const sides = useLabelSides(points);
  const lang = useLang();
  return (
    <>
      {points.map((p) => {
        const active = p.id === selected;
        const side = sides[p.id] ?? "right";
        return (
          <Fragment key={`${p.id}-${active}`}>
          {active && (
            // Halo for the selected place, independent of theme: a near-black outer ring (about 16.6:1 against white
            // cloud) and a white inner ring (about 14.8:1 against dark forest), so it shows on any imagery.
            <CircleMarker center={[p.lat, p.lon]} radius={14} pathOptions={{ color: "#111111", weight: 3, fill: false }} interactive={false} />
          )}
          <CircleMarker
            center={[p.lat, p.lon]}
            radius={active ? 11 : 8}
            pathOptions={{ color: active ? "#ffffff" : ink, fillColor: active ? accent : surface, weight: active ? 3 : 2, fillOpacity: 1 }}
            eventHandlers={{ click: () => onSelect(p.id) }}
          >
            {/* key by side: Leaflet tooltips do not move when the direction prop changes. */}
            <Tooltip key={side} permanent direction={DIRECTION[side]} offset={OFFSET[side]} className={styles.label}>
              {placeLabel(lang, p.id, p.label)}
            </Tooltip>
          </CircleMarker>
          </Fragment>
        );
      })}
    </>
  );
}

/**
 * The fitted view is the widest one the labels are laid out for; zooming out further makes labels
 * overlap neighbouring markers, so the minimum zoom is the fitted zoom. Zooming in stays available.
 */
function LockMinZoomToFit() {
  const map = useMap();
  useEffect(() => {
    map.setMinZoom(map.getZoom());
  }, [map]);
  return null;
}

/**
 * The fit and the minimum zoom depend on the layout (floating panels from 1024px, full-width map below) and on
 * the width of the strip between the panels. After a window resize or tablet rotation, re-fit and re-lock.
 */
function RefitOnResize({ field }: { field: LatLon[] | null }) {
  const map = useMap();
  const fieldRef = useRef(field);
  useEffect(() => {
    fieldRef.current = field;
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastWidth = window.innerWidth;
    const refit = () => {
      if (window.innerWidth === lastWidth) return; // height-only changes (mobile URL bar) keep the view
      lastWidth = window.innerWidth;
      map.invalidateSize();
      map.setMinZoom(4);
      const inset = mapInsets(window.innerWidth);
      const ring = fieldRef.current;
      if (ring && ring.length >= 3) {
        map.fitBounds(ring, { paddingTopLeft: [inset.left + 24, 24], paddingBottomRight: [inset.right + 24, 24], maxZoom: 12, animate: false });
        map.setMinZoom(4);
        return;
      }
      map.fitBounds(POINTS_BOUNDS, { ...fitPadding(), animate: false });
      map.setMinZoom(map.getZoom());
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(refit, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(timer);
    };
  }, [map]);
  return null;
}

/** Only the data credits: a short line that fits a phone. */
function PlainAttributionPrefix() {
  const map = useMap();
  useEffect(() => {
    map.attributionControl?.setPrefix(false);
  }, [map]);
  return null;
}

const NO_URLS: string[] = [];

interface Props {
  points: DemoPoint[];
  selected: string | null;
  onSelect: (id: string) => void;
}

interface MapProps extends Props {
  mode: ViewMode;
  /** GIBS tile URL template for the satellite or NDVI view; null on the plain map. */
  tileUrl: string | null;
  /** Sharper HLS tiles drawn above the main imagery from HLS_MIN_ZOOM, bottom layer first. */
  detailUrls?: string[];
  /** Word before the NASA GIBS link. */
  attribution: string;
  /** The picture has settled: true when most of its tiles came, false when most failed. */
  onPicture: (url: string, ok: boolean) => void;
  drawing: boolean;
  draft: LatLon[];
  field: LatLon[] | null;
  /** Centre of the farmer's field; shown as a marker when there is no outline (typed point). */
  fieldCenter: LatLon | null;
  /** Label of the farmer's own place. */
  fieldName: string | null;
  onAddCorner: (p: LatLon) => void;
  onZoom: (z: number) => void;
  /** Move to the selected town (off for the first-visit example, which keeps the whole region in view). */
  focusTown: boolean;
  /** Fill the parent (full-screen layout) instead of the fixed-height card. */
  fill?: boolean;
}

function fitPadding() {
  const inset = mapInsets(window.innerWidth);
  // Extra room for the place labels (they sit right of their markers) only next to the right panel; on narrow
  // screens the map is full width and the labels fit at a closer zoom.
  // The map view switch and the picture's date lie across the top of the map.
  const LABEL_ROOM = window.innerWidth >= 1280 ? 120 : inset.left ? 64 : 110;
  return { paddingTopLeft: [inset.left + (inset.left ? 24 : 72), 84] as [number, number], paddingBottomRight: [inset.right + LABEL_ROOM, 16] as [number, number] };
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Memoised: tapping tabs, crops or dates must not make Leaflet and its markers render again. */
export default memo(function PointMap({
  points,
  selected,
  onSelect,
  mode,
  tileUrl,
  detailUrls = NO_URLS,
  attribution,
  onPicture,
  drawing,
  draft,
  field,
  fieldCenter,
  fieldName,
  onAddCorner,
  onZoom,
  focusTown,
  fill = false,
}: MapProps) {
  const lang = useLang();
  // Re-render when the Light / Dark switch changes, so marker colours follow the theme without a reload.
  const [scheme, setScheme] = useState(0);
  useEffect(() => {
    const onChange = () => setScheme((n) => n + 1);
    window.addEventListener(THEME_EVENT, onChange);
    return () => window.removeEventListener(THEME_EVENT, onChange);
  }, []);
  // Leaflet writes marker colours as SVG attributes, so read the theme tokens (again only when the scheme changes).
  const { ink, accent, surface, lime, casing } = useMemo(
    () => ({ lime: cssVar("--field-line", "#a8f53a"), casing: cssVar("--field-casing", "#0f2105"), ink: cssVar("--text", "#111111"), accent: cssVar("--accent", "#111111"), surface: cssVar("--surface", "#ffffff") }),
    // `scheme` is the trigger: the CSS variables change with the theme switch, which React cannot see.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scheme],
  );
  const settled = useRef<string | null>(null);
  // The previous picture stays under the new one until that has loaded, so changing the season never blanks the map.
  const [oldUrl, setOldUrl] = useState<string | null>(null);
  const [shownUrl, setShownUrl] = useState(tileUrl);
  if (shownUrl !== tileUrl) {
    setOldUrl(shownUrl);
    setShownUrl(tileUrl);
  }
  const tileHandlers = useMemo(() => {
    const n = { ok: 0, bad: 0 };
    return {
      tileload: () => { n.ok++; },
      tileerror: () => { n.bad++; },
      load: () => {
        if (n.ok + n.bad > 0 && tileUrl) onPicture(tileUrl, n.ok >= n.bad);
        n.ok = 0;
        n.bad = 0;
        settled.current = tileUrl;
        setOldUrl(null);
      },
    };
    // A new picture starts its own count.
     
  }, [tileUrl, onPicture]);
  // Hung requests never fire "load": after a while say so instead of keeping last year's picture under a new date.
  useEffect(() => {
    if (!tileUrl) return;
    const timer = setTimeout(() => {
      if (settled.current === tileUrl) return;
      setOldUrl(null);
      onPicture(tileUrl, false);
    }, 12_000);
    return () => clearTimeout(timer);
  }, [tileUrl, onPicture]);
  return (
    <div
      className={`${styles.wrap} ${fill ? styles.fill : ""}`}
      role="region"
      aria-label={
        lang === "ru"
          ? "Карта севера Казахстана: города и ваше поле. С клавиатуры используйте панель."
          : lang === "kk"
          ? "Солтүстік Қазақстан картасы: қалалар және сіздің алқабыңыз. Пернетақтамен панельді пайдаланыңыз."
          : "Map of northern Kazakhstan: towns and your field. With a keyboard, use the panel."
      }
    >
      <MapContainer
        // Beside the floating panels (from 1024px) fit the points themselves; on narrow screens keep the wider area.
        bounds={fill ? POINTS_BOUNDS : INITIAL_BOUNDS}
        // Full-screen layout: fit the demo area into the strip between the floating panels from the first frame.
        boundsOptions={fill ? fitPadding() : undefined}
        zoomControl={false}
        // Full screen: the viewport is wider than the basemap, so a tight maxBounds would re-centre the view and
        // undo the offset that keeps the places clear of the panels.
        maxBounds={fill ? WIDE_BOUNDS : BOUNDS}
        minZoom={4}
        maxZoom={14}
        keyboard={false}
        // Zoom with a pinch (touch screen or trackpad), a double tap or the +/- buttons; the mouse wheel zooms only
        // in the full-screen layout (WheelZoomWhenFullScreen). Half steps keep wheel zoom smooth.
        scrollWheelZoom={false}
        touchZoom
        zoomSnap={0.5}
        zoomDelta={0.5}
        wheelPxPerZoomLevel={90}
        wheelDebounceTime={30}
        attributionControl
        className={styles.map}
      >
        {oldUrl && tileUrl && <TileLayer key={oldUrl} url={oldUrl} maxNativeZoom={9} maxZoom={14} />}
        {tileUrl && (
          <TileLayer
            key={tileUrl}
            url={tileUrl}
            maxNativeZoom={9}
            maxZoom={14}
            updateWhenZooming={false}
            attribution={`${attribution}: <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noreferrer">NASA GIBS</a>`}
            eventHandlers={tileHandlers}
          />
        )}
        {tileUrl &&
          // Phones get the two nearest sharp days: every layer costs mobile data at each zoom step.
          (window.innerWidth < WIDE ? detailUrls.slice(-2) : detailUrls).map((url, i) => (
            // Empty or cloudy days are transparent or white; days nearer the imagery date sit on top.
            <TileLayer key={url} url={url} minZoom={HLS_MIN_ZOOM} maxNativeZoom={12} maxZoom={14} zIndex={2 + i} updateWhenZooming={false} updateWhenIdle keepBuffer={1} />
          ))}
        <WheelZoomWhenFullScreen />
        {/* Borders in their own pane (z 350): above imagery (tiles, z 200), always below markers and the field
            (overlay pane, z 400), even when the layer is re-created. Keyed by mode: the style is set at creation. */}
        <Pane name="borders" style={{ zIndex: 350 }}>
          <GeoJSON key={mode} pane="borders" data={BASEMAP} style={featureStyle(mode !== "map")} interactive={false} attribution="Natural Earth" />
        </Pane>
        <Markers
          points={points}
          selected={selected}
          onSelect={(id) => {
            if (!drawing) onSelect(id);
          }}
          ink={ink}
          accent={lime}
          surface={surface}
        />
        {field && field.length >= 3 && (
          <>
            <Polygon positions={field} pathOptions={{ color: casing, weight: 7, opacity: 0.75, fill: false }} interactive={false} />
            <Polygon positions={field} pathOptions={{ color: lime, weight: 4, fillColor: lime, fillOpacity: 0.35 }} interactive={false} />
          </>
        )}
        {!field && fieldCenter && fieldName && (
          <CircleMarker center={fieldCenter} radius={9} pathOptions={{ color: casing, fillColor: lime, weight: 3, fillOpacity: 1 }} interactive={false}>
            <Tooltip permanent direction="right" offset={[10, 0]} className={styles.label}>
              {fieldName}
            </Tooltip>
          </CircleMarker>
        )}
        {drawing && draft.length > 0 && (
          <>
            {draft.length >= 3 && (
              <Polygon positions={draft} pathOptions={{ stroke: false, fillColor: lime, fillOpacity: 0.3 }} interactive={false} />
            )}
            <Polyline positions={draft.length >= 3 ? [...draft, draft[0]!] : draft} pathOptions={{ color: casing, weight: 6, opacity: 0.75 }} interactive={false} />
            <Polyline positions={draft.length >= 3 ? [...draft, draft[0]!] : draft} pathOptions={{ color: lime, weight: 3 }} interactive={false} />
            {draft.map((p, i) => (
              <CircleMarker key={i} center={p} radius={7} pathOptions={{ color: casing, fillColor: lime, weight: 3, fillOpacity: 1 }} interactive={false} />
            ))}
          </>
        )}
        <DrawClicks drawing={drawing} draft={draft} onAddCorner={onAddCorner} onZoom={onZoom} />
        <FitField ring={field} center={fieldCenter} />
        <FocusTown town={focusTown ? (points.find((x) => x.id === selected) ?? null) : null} />
        <FollowSize />
        <UnfocusableMarkers version={`${selected}-${points.length}`} />
        <PlainAttributionPrefix />
        <LockMinZoomToFit />
        {fill && <RefitOnResize field={field} />}
        {/* Keyed by language: Leaflet sets the button tooltips only when the control is created. */}
        <ZoomControl
          key={lang}
          position="bottomleft"
          zoomInTitle={lang === "ru" ? "Приблизить" : lang === "kk" ? "Жақындату" : "Zoom in"}
          zoomOutTitle={lang === "ru" ? "Отдалить" : lang === "kk" ? "Алыстату" : "Zoom out"}
        />
      </MapContainer>
    </div>
  );
});
