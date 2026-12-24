"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GLOSSARY, type Term } from "@/lib/i18n/glossary";
import { copy, useLang } from "@/lib/i18n/lang";
import styles from "./Hint.module.css";
import ui from "./ui.module.css";

const T = copy(
  { what: (w: string) => `What is “${w}”?`, close: "Got it" },
  { what: (w: string) => `Что такое «${w}»?`, close: "Понятно" },
  { what: (w: string) => `«${w}» деген не?`, close: "Түсінікті" },
);

/** Phones get a sheet along the bottom of the screen instead of a bubble next to the button. */
const SHEET_MAX = 600;
const GAP = 8;

type Place = { sheet: true } | { sheet: false; left: number; width: number; top?: number; bottom?: number };

/**
 * A small "?" button next to an unfamiliar word; opens a one-sentence explanation. Escape or a click outside closes it.
 * The bubble is rendered into <body> with fixed coordinates: the glass panels use backdrop-filter, which would
 * otherwise make "fixed" relative to the panel and put the bubble far off screen.
 */
export function Hint({ term }: { term: Term }) {
  const lang = useLang();
  const g = GLOSSARY[lang][term];
  const [place, setPlace] = useState<Place | null>(null);
  const open = place !== null;
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLSpanElement>(null);

  const measure = (): Place | null => {
    const b = btn.current;
    if (!b) return null;
    if (window.innerWidth <= SHEET_MAX) return { sheet: true };
    const r = b.getBoundingClientRect();
    const width = Math.min(300, window.innerWidth - 2 * GAP);
    const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, GAP), window.innerWidth - width - GAP);
    // Below the button, or above it when there is little room below.
    return window.innerHeight - r.bottom > 160
      ? { sheet: false, left, width, top: r.bottom + 6 }
      : { sheet: false, left, width, bottom: window.innerHeight - r.top + 6 };
  };

  useEffect(() => {
    if (!open) return;
    pop.current?.focus({ preventScroll: true }); // so a screen reader reads the explanation at once
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || pop.current?.contains(t)) return;
      setPlace(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || (e.key === "Tab" && !pop.current?.querySelector("button"))) {
        e.preventDefault();
        setPlace(null);
        btn.current?.focus();
      }
    };
    // The panels scroll on their own: follow the button, and close if it leaves the screen.
    const onMove = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) setPlace(null);
      else setPlace(measure());
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const style =
    place && !place.sheet
      ? { left: place.left, width: place.width, ...(place.top !== undefined ? { top: place.top } : { bottom: place.bottom }) }
      : undefined;

  return (
    <span className={styles.wrap}>
      <button
        ref={btn}
        type="button"
        className={styles.q}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={T[lang].what(g.word)}
        onClick={(e) => {
          // Inside a <summary> the click would also open or close the card.
          e.preventDefault();
          e.stopPropagation();
          setPlace((p) => (p ? null : measure()));
        }}
      >
        ?
      </button>
      {open &&
        createPortal(
          <span ref={pop} id={id} role="dialog" aria-label={g.word} tabIndex={-1} lang={lang} className={`${styles.pop} ${place.sheet ? styles.sheet : ""}`} style={style}>
            <strong>{g.word}.</strong> {g.text}
            {(
              <button type="button" className={ui.quiet} onClick={() => { setPlace(null); btn.current?.focus(); }}>{T[lang].close}</button>
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}
