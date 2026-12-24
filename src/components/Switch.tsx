"use client";

import type { CSSProperties } from "react";
import tabs from "./Tabs.module.css";
import styles from "./Switch.module.css";

/** A small choice (language, map view) with the same flowing lime drop as the main tabs. */
export function Switch<T extends string>({ label, options, value, onChange, bare = false }: {
  label: string;
  options: { value: T; label: string; name?: string; lang?: string }[];
  value: T;
  onChange: (v: T) => void;
  /** No track of its own: it already sits inside a capsule. */
  bare?: boolean;
}) {
  const at = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="group" aria-label={label} className={`${styles.track} ${bare ? styles.bare : ""}`}>
      <span className={tabs.knob} aria-hidden="true" style={{ "--i": at, "--n": options.length } as CSSProperties}>
        <span key={value} className={tabs.drop} />
      </span>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} aria-label={o.name && `${o.label}, ${o.name}`} lang={o.lang} className={styles.item} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
