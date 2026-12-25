/** How the phone on /pitch moves with native scrolling: it tips over as the first slide leaves, stands up again at the
    three questions, and turns from side to side while its screen changes. Nothing runs between scroll events. */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };

/** rotateX, rotateY, rotateZ in degrees, scale. */
type Pose = readonly [number, number, number, number];
const REST: Pose = [5, -16, 5, 1];
const TIPPED: Pose = [43, -30, -24, 0.84];
const SIDES: readonly Pose[] = [[4, -20, 3, 1], [4, 20, -3, 1], [4, -20, 3, 1]];
const mix = (a: Pose, b: Pose, t: number): Pose => [0, 1, 2, 3].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as Pose;
const css = ([x, y, z, s]: Pose, dx = 0, dy = 0) =>
  `perspective(1200px) translate3d(${dx}px, ${dy}px, 0) rotateX(${x}deg) rotateY(${y}deg) rotateZ(${z}deg) scale(${s})`;

/** Scrolling from one question to the next, in stage heights. The page's CSS uses the same number for the slide's length. */
export const STEP = 1.1;

export interface PhoneParts {
  hero: HTMLElement; heroCopy: HTMLElement; heroPhone: HTMLElement;
  answers: HTMLElement; phone: HTMLElement; track: HTMLElement; texts: HTMLElement[];
  /** Colour layers of the second and third question. */
  tints: HTMLElement[];
}

export function followScroll(p: PhoneParts): () => void {
  let frame = 0;
  const heroStage = p.hero.firstElementChild as HTMLElement;
  const stage = p.answers.firstElementChild as HTMLElement;

  const draw = () => {
    frame = 0;
    const h = stage.clientHeight;
    const heroBox = p.hero.getBoundingClientRect();
    if (heroBox.bottom > 0) {
      const t = clamp(-heroBox.top / Math.max(1, heroBox.height - heroStage.clientHeight));
      const fall = smooth(0, 1, t), gone = smooth(0.02, 0.4, t);
      // Layout offsets ignore transforms, so the way to the middle of the stage stays right while the phone moves.
      const box = p.heroPhone.offsetParent as HTMLElement;
      const dx = heroStage.clientWidth / 2 - (box.offsetLeft + box.offsetWidth / 2);
      const dy = heroStage.clientHeight / 2 - (box.offsetTop + box.offsetHeight / 2);
      p.heroPhone.style.transform = css(mix(REST, TIPPED, fall), dx * fall, dy * fall);
      p.heroCopy.style.transform = `translateY(${-gone * h * 0.2}px)`;
      p.heroCopy.style.opacity = String(1 - gone);
      p.heroCopy.style.pointerEvents = gone > 0.8 ? "none" : "";
    }
    const top = p.answers.getBoundingClientRect().top;
    if (top < h && top > -p.answers.offsetHeight) {
      const raw = clamp(-top / (h * STEP), 0, SIDES.length - 1);
      const from = Math.min(SIDES.length - 2, Math.floor(raw));
      const turn = smooth(0.25, 0.75, raw - from);
      const [x, y, z, s] = mix(SIDES[from]!, SIDES[from + 1]!, turn);
      const lift = Math.sin(turn * Math.PI);
      const rise = smooth(0.25, 1, 1 - Math.max(0, top) / h);
      p.phone.style.transform = css(mix(TIPPED, [x + 14 * lift, y, z, s - 0.07 * lift], rise));
      p.track.style.transform = `translateX(${(-100 * (from + turn)) / SIDES.length}%)`;
      p.tints.forEach((el, i) => { el.style.transform = `translateY(${100 * (1 - clamp(from + turn - i))}%)`; });
      p.texts.forEach((el, i) => {
        const off = i - (from + turn);
        el.style.opacity = String(1 - smooth(0.15, 0.5, Math.abs(off)));
        el.style.transform = `translateY(${off * 28}px)`;
      });
    }
  };
  // Tabbing back to a faded button brings the first slide back, so focus is never invisible.
  const show = () => { if (p.heroCopy.style.pointerEvents) window.scrollTo({ top: 0, behavior: "instant" }); };
  p.heroCopy.addEventListener("focusin", show);
  const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };
  const watch = new ResizeObserver(wake);
  watch.observe(document.body);
  watch.observe(stage);
  window.addEventListener("scroll", wake, { passive: true });
  draw();
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    p.heroCopy.removeEventListener("focusin", show);
    window.removeEventListener("scroll", wake);
    for (const el of [p.heroCopy, p.heroPhone, p.phone, p.track, ...p.texts, ...p.tints]) el.removeAttribute("style");
  };
}
