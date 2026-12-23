"use client";

import { useEffect, useId, type RefObject } from "react";

/*
 * Edge refraction for the glass panels, like Apple's Liquid Glass: near the rim the map behind the panel bends
 * inwards, as through the thick edge of a drop of water. Built as an SVG displacement filter sized to the element
 * and used as `backdrop-filter: url(#id) blur(...)` (AGENTS.md "Liquid Glass").
 *
 * Only Chromium renders SVG filters in backdrop-filter; everywhere else the plain blur stays. The filter is
 * switched off while the map is dragged or zoomed (html[data-map-moving], set in PointMap) and when the person
 * asked for less transparency or more contrast (--panel-filter is "none" then, so the whole value is dropped).
 */

/** Width of the bending band along each edge, in CSS pixels. */
const BAND = 30;
/** Strongest shift at the very edge, in CSS pixels (feDisplacementMap moves by scale × (value − 0.5)). */
const SCALE = 90;

/** Taller surfaces get the plain blur only. */
const MAX_HEIGHT = 1400;

function isChromium(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } };
  return Boolean(nav.userAgentData?.brands?.some((b) => b.brand === "Chromium"));
}

/** A displacement map: red (or green) is 255 at one edge and 0 at the other, neutral 128 in the middle. */
function edgeMap(w: number, h: number, axis: "x" | "y"): string {
  const b = Math.min(BAND, Math.floor((axis === "x" ? w : h) / 3));
  // Channel order rgb: x shift in red, y shift in green, blue is a constant neutral 128 for the other axis.
  const c = (v: number) => (axis === "x" ? `rgb(${v},0,128)` : `rgb(0,${v},128)`);
  const len = axis === "x" ? w : h;
  const grad = (id: string, from: number, to: number) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${axis === "x" ? 1 : 0}" y2="${axis === "y" ? 1 : 0}">` +
    `<stop offset="0" stop-color="${c(from)}"/><stop offset="1" stop-color="${c(to)}"/></linearGradient>`;
  const band = (id: string, at: number) =>
    axis === "x"
      ? `<rect x="${at}" y="0" width="${b}" height="${h}" fill="url(#${id})"/>`
      : `<rect x="0" y="${at}" width="${w}" height="${b}" fill="url(#${id})"/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<defs>${grad("a", 255, 128)}${grad("b", 128, 0)}</defs>` +
    `<rect width="${w}" height="${h}" fill="${c(128)}"/>${band("a", 0)}${band("b", len - b)}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function filterMarkup(id: string, w: number, h: number): string {
  return (
    `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" ` +
    `primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
    `<feImage href="${edgeMap(w, h, "x")}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="mx"/>` +
    `<feImage href="${edgeMap(w, h, "y")}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="my"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="mx" scale="${SCALE}" xChannelSelector="R" yChannelSelector="B" result="dx"/>` +
    `<feDisplacementMap in="dx" in2="my" scale="${SCALE}" xChannelSelector="B" yChannelSelector="G"/>` +
    `</filter>`
  );
}

/** Adds edge refraction to one glass surface. Sets `--lg-refract` on the element; its CSS puts that before the blur. */
export function useLiquidGlass(ref: RefObject<HTMLElement | null>): void {
  const reactId = useId();
  useEffect(() => {
    const el = ref.current;
    if (!el || !isChromium()) return;
    const id = `lg-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const host = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    host.setAttribute("width", "0");
    host.setAttribute("height", "0");
    host.setAttribute("aria-hidden", "true");
    host.style.position = "absolute";
    document.body.appendChild(host);

    let last = "";
    const update = () => {
      const w = Math.round(el.offsetWidth);
      const h = Math.round(el.offsetHeight);
      const key = `${w}x${h}`;
      if (key === last) return;
      last = key;
      // A phone panel can be thousands of pixels tall: there a filter that size costs more than it shows.
      if (w < 8 || h < 8 || h > MAX_HEIGHT) {
        el.style.removeProperty("--lg-refract");
        return;
      }
      host.innerHTML = filterMarkup(id, w, h);
      el.style.setProperty("--lg-refract", `url(#${id})`);
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => {
      ro.disconnect();
      el.style.removeProperty("--lg-refract");
      host.remove();
    };
  }, [ref, reactId]);
}
