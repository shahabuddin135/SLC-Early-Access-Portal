"use client";

import {
  Fragment,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import gsap from "gsap";
import { sound } from "./audio";

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

// ── environment ──────────────────────────────────────────────────────────────
const noop = () => () => {};
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia(motionQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(motionQuery).matches,
    () => false,
  );
}
/** Non-hook read for code that runs inside timelines. */
export const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia(motionQuery).matches;

function subscribeResize(cb: () => void) {
  window.addEventListener("resize", cb);
  window.addEventListener("orientationchange", cb);
  return () => {
    window.removeEventListener("resize", cb);
    window.removeEventListener("orientationchange", cb);
  };
}
/** Viewport size as a stable "w×h" snapshot (SSR assumes a 16:9 desktop). */
export function useViewport(): { w: number; h: number } {
  const snap = useSyncExternalStore(
    subscribeResize,
    () => `${window.innerWidth}x${window.innerHeight}`,
    () => "1600x900",
  );
  const [w, h] = snap.split("x").map(Number);
  return { w, h };
}

export function useSearch(): string {
  return useSyncExternalStore(noop, () => window.location.search, () => "");
}

// ── Liquid text ──────────────────────────────────────────────────────────────
// Each glyph (or word) rises out of a blur and settles — a "pour" rather than
// a fade. With `grad`, one continuous gradient runs across the whole phrase:
// every glyph carries the gradient itself, offset by its own position, so the
// colour stays continuous while each glyph moves independently.

export const GRADS = {
  moon: "linear-gradient(100deg, #FFF4D6 0%, #FFD08A 34%, #FF8A50 62%, #FF3D8B 100%)",
  ember: "linear-gradient(100deg, #FFD6A8 0%, #FF8A50 40%, #FF4500 75%, #FF3D8B 100%)",
  aurora: "linear-gradient(100deg, #B9A8FF 0%, #FF8AD8 45%, #FFB36B 100%)",
  ice: "linear-gradient(100deg, #E8F1FF 0%, #A9C8FF 45%, #C9A8FF 100%)",
  mint: "linear-gradient(100deg, #D7FFF1 0%, #5EF0C0 55%, #3BC6FF 100%)",
  clay: "linear-gradient(100deg, #FFD9C6 0%, #EE9F82 45%, #D97757 100%)",
  dusk: "linear-gradient(100deg, #C9B8FF 0%, #A78BFA 40%, #FF6B9A 100%)",
} as const;
export type GradKey = keyof typeof GRADS;

function paintGradient(root: HTMLElement) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  root.querySelectorAll<HTMLElement>(".lq-u").forEach((u) => {
    u.style.backgroundSize = `${W}px ${H}px`;
    u.style.backgroundPosition = `${-u.offsetLeft}px ${-u.offsetTop}px`;
  });
}

export function Liquid({
  text,
  className,
  style,
  grad,
  by = "chars",
  play = true,
  delay = 0,
  stagger,
  dur = 1.05,
  blur = 14,
  rise = 70,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
  grad?: GradKey;
  by?: "chars" | "words";
  play?: boolean;
  delay?: number;
  stagger?: number;
  dur?: number;
  blur?: number;
  rise?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    if (grad) {
      paintGradient(el);
      document.fonts?.ready.then(() => alive && paintGradient(el));
    }
    const units = el.querySelectorAll<HTMLElement>(".lq-u");
    const reduced = prefersReduced();
    const ctx = gsap.context(() => {
      if (!play) {
        gsap.set(units, { opacity: 0 });
        return;
      }
      gsap.fromTo(
        units,
        reduced
          ? { opacity: 0 }
          : { opacity: 0, yPercent: rise, scaleY: 1.32, skewX: -6, filter: `blur(${blur}px)` },
        {
          opacity: 1,
          yPercent: 0,
          scaleY: 1,
          skewX: 0,
          filter: "blur(0px)",
          duration: reduced ? 0.4 : dur,
          ease: "expo.out",
          delay,
          stagger: stagger ?? (by === "chars" ? 0.024 : 0.05),
          transformOrigin: "50% 100%",
          clearProps: "filter",
        },
      );
    }, el);
    return () => {
      alive = false;
      ctx.revert();
    };
  }, [text, play, grad, by, delay, stagger, dur, blur, rise]);

  const words = text.split(" ");
  return (
    <span
      ref={ref}
      className={cx("lq", grad && "lq-grad", className)}
      style={grad ? ({ ...style, "--lq-grad": GRADS[grad] } as CSSProperties) : style}
    >
      <span className="st-sr">{text}</span>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span className="lq-w" aria-hidden>
            {by === "chars" ? (
              [...w].map((ch, j) => (
                <span className="lq-u" key={j}>
                  {ch}
                </span>
              ))
            ) : (
              <span className="lq-u">{w}</span>
            )}
          </span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}

// ── Glass ────────────────────────────────────────────────────────────────────
export function Glass({
  className,
  style,
  children,
  tint = "ember",
}: {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  tint?: "ember" | "violet" | "blue" | "mint" | "clay" | "plain";
}) {
  return (
    <div className={cx("st-glass", `tint-${tint}`, className)} style={style}>
      {children}
    </div>
  );
}

/** A glass terminal / app window with traffic-light chrome. */
export function Win({
  title,
  className,
  style,
  children,
  tint,
}: {
  title: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  tint?: "ember" | "violet" | "blue" | "mint" | "clay" | "plain";
}) {
  return (
    <Glass className={cx("st-win", className)} style={style} tint={tint}>
      <div className="st-win-bar">
        <i className="d1" />
        <i className="d2" />
        <i className="d3" />
        <span>{title}</span>
      </div>
      <div className="st-win-body">{children}</div>
    </Glass>
  );
}

/**
 * A terminal line. `tone` picks the gradient the text is painted with; lines
 * start hidden (CSS) and a scene reveals them with a left-to-right wipe.
 */
export function TL({
  tone = "base",
  children,
  className,
}: {
  tone?: "base" | "cmd" | "ok" | "warn" | "block" | "note" | "dim" | "brand" | "info" | "add" | "del";
  children: ReactNode;
  className?: string;
}) {
  return <div className={cx("st-tl", `tl-${tone}`, className)}>{children}</div>;
}

/** Reveal terminal lines inside `scope` with a quick print-wipe. */
export function printLines(
  tl: gsap.core.Timeline,
  targets: string | Element[] | NodeListOf<Element>,
  at: number | string = "<",
  each = 0.11,
) {
  tl.fromTo(
    targets,
    { opacity: 0, clipPath: "inset(0 100% 0 0)", x: -6 },
    { opacity: 1, clipPath: "inset(0 0% 0 0)", x: 0, duration: 0.42, ease: "power2.out", stagger: each },
    at,
  );
  return tl;
}

/** Type text into an element character by character (for commands), with a key click per letter. */
export function typeInto(
  tl: gsap.core.Timeline,
  el: Element | null,
  text: string,
  at: number | string = "<",
  cps = 26,
) {
  if (!el) return tl;
  const state = { n: 0 };
  let shown = 0;
  tl.to(
    state,
    {
      n: text.length,
      duration: text.length / cps,
      ease: "none",
      onStart: () => {
        el.textContent = "";
        shown = 0;
      },
      onUpdate: () => {
        const n = Math.round(state.n);
        if (n > shown && text[n - 1] !== " ") sound.sfx("type");
        shown = n;
        el.textContent = text.slice(0, n);
      },
    },
    at,
  );
  return tl;
}

/** Count a number up inside an element, ticking as it goes. */
export function countUp(
  tl: gsap.core.Timeline,
  el: Element | null,
  to: number,
  at: number | string = "<",
  duration = 1.1,
  ticks = 0,
) {
  if (!el) return tl;
  const state = { v: 0 };
  let ticked = 0;
  tl.to(
    state,
    {
      v: to,
      duration,
      ease: "power3.out",
      onUpdate: () => {
        el.textContent = Math.round(state.v).toLocaleString("en-US");
        const k = Math.floor((state.v / to) * ticks);
        if (k > ticked) {
          ticked = k;
          sound.sfx("count");
        }
      },
    },
    at,
  );
  return tl;
}
