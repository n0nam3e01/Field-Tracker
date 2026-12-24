import styles from "./ui.module.css";

/** Years out of ten as ten dots. Decorative: the same number is always written next to it. */
export function Dots({ n, small = false }: { n: number; small?: boolean }) {
  return (
    <span className={`${styles.dots} ${small ? styles.dotsSmall : ""}`} aria-hidden="true" data-marks>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} data-on={i < n || undefined} />
      ))}
    </span>
  );
}
