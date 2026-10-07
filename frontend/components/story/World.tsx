"use client";

import { memo, useMemo, type CSSProperties, type ReactElement } from "react";
import { Pixels, neonRows } from "./pixel";
import type { Mood, Orient } from "./script";

// The world behind every scene: one moonlit night over a coastal city, drawn as
// pixel art on a grid of PX stage units per pixel. It is generated, not drawn
// by hand, from a hash of each pixel's stage coordinate — so it is identical on
// the server and the client, and widening the window only reveals more of the
// same sky rather than reshuffling it.
//
// Everything that never moves lives in one static SVG, painted once. Anything
// animated (twinkles, blinking lights, clouds, moon glints, the roof) is its
// own small element, so the browser composites it instead of repainting
// thousands of rects — and re-blurring them behind every glass panel — each frame.

export const PX = 5;

export const LAYOUT = {
  landscape: { w: 1600, h: 900, horizon: 100, moon: [264, 34], cityTo: 172, roof: 122, sign: 46, antenna: 300 },
  portrait: { w: 900, h: 1600, horizon: 181, moon: [130, 27], cityTo: 104, roof: 226, sign: 136, antenna: 12 },
} as const;

export interface Extent {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
}

/**
 * The pixel window that covers the whole viewport around the stage. `m` is the
 * viewport's overhang past each stage edge, in stage units (the stage isn't
 * always centred: a video keeps it inside a platform's safe zone).
 */
export function worldExtent(orient: Orient, m: { left: number; right: number; top: number; bottom: number }): Extent {
  const L = LAYOUT[orient];
  const o = (v: number) => Math.max(0, v);
  return {
    c0: Math.floor(-o(m.left) / PX) - 1,
    r0: Math.floor(-o(m.top) / PX) - 1,
    c1: Math.ceil((L.w + o(m.right)) / PX) + 1,
    r1: Math.ceil((L.h + o(m.bottom)) / PX) + 1,
  };
}

// Deterministic per-pixel noise.
function hash(x: number, y: number, s = 0): number {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s, 2246822519)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}

// Sky bands by distance above the horizon (pixels), deepest last.
const SKY: Array<[number, string]> = [
  [4, "#7A3C80"],
  [9, "#62307A"],
  [16, "#4B2973"],
  [25, "#38216A"],
  [36, "#2A1B5E"],
  [50, "#1F1650"],
  [68, "#171242"],
  [92, "#110E35"],
  [Infinity, "#0B0A27"],
];
// Sea bands by distance below the horizon.
const SEA: Array<[number, string]> = [
  [2, "#1F1A4F"],
  [5, "#18143F"],
  [10, "#131034"],
  [18, "#0F0C2B"],
  [Infinity, "#0A0922"],
];

const CLOUDS = {
  long: [
    ".............aaaaa................",
    "......aaaaaaaAAAAAaaaaa...........",
    "..aaaaAAAAAAAAAAAAAAAAAaaaaaa.....",
    "aaAAAAAAAAAAAAAAAAAAAAAAAAAAAAaaa.",
    ".bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.",
  ],
  puff: [
    ".........aaaaaa.........",
    ".....aaaaAAAAAAaaa......",
    "..aaaAAAAAAAAAAAAAAaa...",
    "aaAAAAAAAAAAAAAAAAAAAAa.",
    "AAAAAAAAAAAAAAAAAAAAAAAA",
    ".bbbbbbbbbbbbbbbbbbbbbb.",
  ],
};
const CLOUD_PAL = { a: "#4E45A0", A: "#2A2368", b: "#1E1952" };

function moonRows(r: number): string[] {
  const craters: Array<[number, number, number]> = [
    [-5, -4, 3.2],
    [4, 3, 2.4],
    [-2, 7, 2],
    [7, -6, 1.7],
    [-8, 3, 1.5],
    [2, -9, 1.3],
  ];
  const rows: string[] = [];
  for (let dy = -r; dy <= r; dy++) {
    let line = "";
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r + 0.35) {
        line += ".";
        continue;
      }
      let ch = "M";
      for (const [cx, cy, cr] of craters) {
        const cd = Math.hypot(dx - cx, dy - cy);
        if (cd <= cr) ch = cd > cr - 1 && dx - cx + (dy - cy) > 0 ? "K" : "k";
      }
      if (d > r - 1.4 && dx - dy < -5) ch = "m";
      if (d > r - 1.2 && dx - dy > 7) ch = "H";
      line += ch;
    }
    rows.push(line);
  }
  return rows;
}
const MOON_PAL = { M: "#FFF1C9", m: "#EED9A6", k: "#EAD39F", K: "#DCC08A", H: "#FFFCF0" };
const MOON_R = 16;

/** A small animated pixel (twinkling star, blinking light), placed in world pixels. */
interface Spot {
  x: number;
  y: number;
  plus?: boolean;
  color: string;
  dur: number;
  delay: number;
}

interface Built {
  base: ReactElement[];
  twinkles: Spot[];
  lights: Spot[];
  shimmer: ReactElement[][];
  shimmerBox: { x0: number; y0: number; x1: number; y1: number };
  roof: ReactElement[];
}

function build(orient: Orient, e: Extent): Built {
  const L = LAYOUT[orient];
  const { c0, r0, c1, r1 } = e;
  const W = c1 - c0;
  const hz = L.horizon;
  const [mx, my] = L.moon;
  const base: ReactElement[] = [];
  const twinkles: Spot[] = [];
  const lights: Spot[] = [];

  // ── sky bands with a one-row dither at each boundary ──
  let bottom: number = hz;
  for (let i = 0; i < SKY.length; i++) {
    const [dist, color] = SKY[i];
    const top = dist === Infinity ? r0 : hz - dist;
    if (bottom > r0) base.push(<rect key={`b${i}`} x={c0} y={Math.max(top, r0)} width={W} height={bottom - Math.max(top, r0)} fill={color} />);
    if (i < SKY.length - 1 && top > r0) base.push(<rect key={`d${i}`} x={c0} y={top} width={W} height={1} fill={`url(#dith${i})`} />);
    bottom = top;
    if (top <= r0) break;
  }
  base.push(
    <circle key="halo" cx={mx + 0.5} cy={my + 0.5} r={MOON_R * 7} fill="url(#moonHalo)" shapeRendering="auto" />,
  );

  // ── stars: most are static; about a third twinkle as their own elements ──
  for (let y = r0; y < hz - 12; y++) {
    for (let x = c0; x < c1; x++) {
      if (hash(x, y, 1) > 0.0062) continue;
      if (Math.hypot(x - mx, y - my) < MOON_R + 6) continue;
      const t = hash(x, y, 2);
      const plus = t < 0.07;
      const color = plus ? "#FFF6DE" : t < 0.33 ? "#CBC5F4" : "#6F69AE";
      if (hash(x, y, 3) < 0.34) {
        twinkles.push({ x, y, plus, color, dur: 3 + hash(x, y, 5) * 4, delay: -hash(x, y, 4) * 7 });
      } else if (plus) {
        base.push(
          <g key={`s${x}.${y}`}>
            <rect x={x - 1} y={y} width={3} height={1} fill="#9C95D8" />
            <rect x={x} y={y - 1} width={1} height={3} fill="#9C95D8" />
            <rect x={x} y={y} width={1} height={1} fill={color} />
          </g>,
        );
      } else {
        base.push(<rect key={`s${x}.${y}`} x={x} y={y} width={1} height={1} fill={color} />);
      }
    }
  }
  base.push(<Pixels key="moon" rows={moonRows(MOON_R)} pal={MOON_PAL} x={mx - MOON_R} y={my - MOON_R} />);

  // ── city skyline: far towers, then near blocks with lit windows ──
  const reflections = new Map<number, string>();
  const taper = (x: number) => {
    const t = (L.cityTo - x) / 26;
    return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t);
  };
  let i = 0;
  for (let x = c0 - 4; x < L.cityTo + 6; i++) {
    const w = 5 + Math.floor(hash(i, 7, 11) * 9);
    const h = Math.round((14 + hash(i, 8, 11) * 30) * taper(x + w / 2));
    if (h > 2) {
      base.push(<rect key={`f${i}`} x={x} y={hz - h} width={w} height={h} fill="#1D1748" />);
      if (hash(i, 9, 11) < 0.3) {
        const ax = x + Math.floor(w / 2);
        base.push(<rect key={`fa${i}`} x={ax} y={hz - h - 5} width={1} height={5} fill="#2B2463" />);
        lights.push({ x: ax, y: hz - h - 6, color: "#FF3D5A", dur: 2.4, delay: -hash(i, 1, 9) * 3 });
      }
    }
    x += w + (hash(i, 10, 11) < 0.25 ? 1 : 0);
  }
  const lx = Math.round(L.cityTo * 0.42);
  if (lx > c0 + 4) {
    base.push(<rect key="lm" x={lx} y={hz - 50} width={7} height={50} fill="#1A1544" />);
    base.push(<rect key="lm2" x={lx + 1} y={hz - 56} width={5} height={6} fill="#1A1544" />);
    base.push(<rect key="lm3" x={lx + 3} y={hz - 66} width={1} height={10} fill="#2B2463" />);
    lights.push({ x: lx + 3, y: hz - 67, color: "#FF3D5A", dur: 2.4, delay: -1.1 });
    for (let y = hz - 46; y < hz - 4; y += 3) base.push(<rect key={`lmw${y}`} x={lx + 2} y={y} width={3} height={1} fill="#3B3380" />);
  }
  let j = 0;
  for (let x = c0 - 2; x < L.cityTo + 2; j++) {
    const w = 4 + Math.floor(hash(j, 7, 21) * 8);
    const h = Math.round((5 + hash(j, 8, 21) * 19) * taper(x + w / 2));
    if (h > 1) {
      base.push(<rect key={`n${j}`} x={x} y={hz - h} width={w} height={h} fill="#120F30" />);
      for (let wy = hz - h + 2; wy < hz - 1; wy += 3) {
        for (let wx = x + 1; wx < x + w - 1; wx += 2) {
          const p = hash(wx, wy, 31);
          if (p > 0.27) continue;
          const color = p < 0.17 ? "#FFC266" : p < 0.235 ? "#FF8A4C" : "#9ADFFF";
          base.push(<rect key={`w${wx}.${wy}`} x={wx} y={wy} width={1} height={1} fill={color} />);
          if (wy > hz - 9 && hash(wx, wy, 34) < 0.5) reflections.set(wx, color);
        }
      }
    }
    x += w;
  }
  base.push(<rect key="shore" x={c0} y={hz} width={L.cityTo + 4 - c0} height={1} fill="#0D0B25" />);
  for (let x = c0; x < L.cityTo; x += 5 + Math.floor(hash(x, 3, 41) * 6)) {
    base.push(<rect key={`hl${x}`} x={x} y={hz} width={1} height={1} fill="#FFD98A" />);
  }

  // ── sea, sparkles, reflections ──
  base.push(<rect key="hzline" x={L.cityTo + 4} y={hz} width={c1 - L.cityTo - 4} height={1} fill="#2C2566" />);
  let top = hz + 1;
  for (let k = 0; k < SEA.length; k++) {
    const [dist, color] = SEA[k];
    const b = dist === Infinity ? r1 : hz + 1 + dist;
    if (top < r1) base.push(<rect key={`sea${k}`} x={c0} y={top} width={W} height={Math.min(b, r1) - top} fill={color} />);
    if (k < SEA.length - 1 && b < r1) base.push(<rect key={`sd${k}`} x={c0} y={b} width={W} height={1} fill={`url(#sdith${k})`} />);
    top = b + (k < SEA.length - 1 ? 1 : 0);
  }
  for (let y = hz + 2; y < r1; y++) {
    for (let x = c0; x < c1; x++) {
      if (hash(x, y, 51) > 0.011) continue;
      if (Math.abs(x - mx) < 10 + (y - hz) * 0.6) continue;
      const len = 2 + Math.floor(hash(x, y, 52) * 5);
      base.push(<rect key={`sp${x}.${y}`} x={x} y={y} width={len} height={1} fill={hash(x, y, 53) < 0.3 ? "#3E378F" : "#2A2470"} />);
    }
  }
  for (const [rx, color] of reflections) {
    for (let y = hz + 2; y < hz + 2 + 4 + Math.floor(hash(rx, 1, 61) * 8); y += 2) {
      base.push(<rect key={`cr${rx}.${y}`} x={rx} y={y} width={1} height={1} fill={color} opacity={0.32} />);
    }
  }
  // the moon's glints, in three shimmer groups
  const shimmer: ReactElement[][] = [[], [], []];
  let sx0: number = mx;
  let sx1: number = mx;
  for (let y = hz + 1; y < r1; y++) {
    const dk = y - hz;
    const spread = 5 + dk * 0.55;
    for (let n = 0; n < 3; n++) {
      if (hash(y, n, 71) > (n === 0 ? 0.8 : 0.42)) continue;
      const len = 2 + Math.floor(hash(y, n, 72) * (4 + dk * 0.16));
      const x = Math.round(mx + (hash(y, n, 73) - 0.5) * 2 * spread - len / 2);
      sx0 = Math.min(sx0, x);
      sx1 = Math.max(sx1, x + len);
      const color = dk < 8 ? "#FFF1C9" : dk < 22 ? "#F3D9A0" : "#BFA376";
      shimmer[(y + n) % 3].push(<rect key={`m${y}.${n}`} x={x} y={y} width={len} height={1} fill={color} opacity={Math.max(0.35, 1 - dk / 70)} />);
    }
  }

  // ── rooftop parapet (its own layer; slides away in scenes that don't use it) ──
  const roof: ReactElement[] = [];
  const ry = L.roof;
  roof.push(<rect key="face" x={c0} y={ry + 3} width={W} height={r1 - ry - 3} fill="url(#brick)" />);
  roof.push(<rect key="fade" x={c0} y={ry + 3} width={W} height={r1 - ry - 3} fill="url(#roofFade)" />);
  roof.push(<rect key="cap" x={c0} y={ry} width={W} height={3} fill="#4B4488" />);
  roof.push(<rect key="caplit" x={c0} y={ry} width={W} height={1} fill="#9A92E6" />);
  roof.push(<rect key="capsh" x={c0} y={ry + 3} width={W} height={1} fill="#1A1640" />);
  const sx = L.sign;
  roof.push(<rect key="post1" x={sx + 5} y={ry - 5} width={2} height={5} fill="#3A3478" />);
  roof.push(<rect key="post2" x={sx + 21} y={ry - 5} width={2} height={5} fill="#3A3478" />);
  roof.push(<rect key="box" x={sx} y={ry - 21} width={28} height={16} fill="#15112E" />);
  roof.push(<rect key="boxe" x={sx} y={ry - 21} width={28} height={1} fill="#3A3478" />);
  const ax = L.antenna;
  roof.push(<rect key="ant" x={ax} y={ry - 34} width={1} height={34} fill="#5E57A8" />);
  roof.push(<rect key="ant1" x={ax - 3} y={ry - 26} width={7} height={1} fill="#5E57A8" />);
  roof.push(<rect key="ant2" x={ax - 2} y={ry - 19} width={5} height={1} fill="#5E57A8" />);

  return { base, twinkles, lights, shimmer, shimmerBox: { x0: sx0, y0: hz + 1, x1: sx1, y1: r1 }, roof };
}

export const World = memo(function World({
  orient,
  extent,
  roof,
  mood,
}: {
  orient: Orient;
  extent: Extent;
  roof: boolean;
  mood: Mood;
}) {
  const L = LAYOUT[orient];
  const { c0, r0, c1, r1 } = extent;
  const built = useMemo(() => build(orient, extent), [orient, extent]);
  const [mx, my] = L.moon;
  // world pixel → px inside this layer (stage units)
  const at = (x: number, y: number): CSSProperties => ({ left: (x - c0) * PX, top: (y - r0) * PX });
  const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ ...at(x, y), width: w * PX, height: h * PX });
  const clouds: Array<{ k: string; rows: string[]; x: number; y: number }> = [
    { k: "c1", rows: CLOUDS.long, x: mx - 22, y: my + 8 },
    { k: "c2", rows: CLOUDS.puff, x: orient === "landscape" ? 52 : 14, y: orient === "landscape" ? 26 : 118 },
    { k: "c3", rows: CLOUDS.long, x: orient === "landscape" ? 150 : 96, y: orient === "landscape" ? 58 : 150 },
  ];
  const { x0, y0, x1, y1 } = built.shimmerBox;
  const roofTop = L.roof - 40;
  const glowR = MOON_R * 3.4 * PX;

  return (
    <div
      className={`st-world mood-${mood}${roof ? " has-roof" : ""}`}
      style={{ left: c0 * PX, top: r0 * PX, width: (c1 - c0) * PX, height: (r1 - r0) * PX }}
      aria-hidden
    >
      <svg
        className="st-wl"
        viewBox={`${c0} ${r0} ${c1 - c0} ${r1 - r0}`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        <defs>
          {SKY.slice(0, -1).map(([, color], k) => (
            <pattern key={k} id={`dith${k}`} width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="2" height="2" fill={color} />
              <rect width="1" height="1" fill={SKY[k + 1][1]} />
              <rect x="1" y="1" width="1" height="1" fill={SKY[k + 1][1]} />
            </pattern>
          ))}
          {SEA.slice(0, -1).map(([, color], k) => (
            <pattern key={k} id={`sdith${k}`} width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="2" height="2" fill={SEA[k + 1][1]} />
              <rect width="1" height="1" fill={color} />
              <rect x="1" y="1" width="1" height="1" fill={color} />
            </pattern>
          ))}
          <radialGradient id="moonHalo">
            <stop offset="0" stopColor="#B9A8FF" stopOpacity="0.16" />
            <stop offset="1" stopColor="#B9A8FF" stopOpacity="0" />
          </radialGradient>
        </defs>
        {built.base}
      </svg>

      <i
        className="st-glow"
        style={{ left: (mx + 0.5 - c0) * PX - glowR, top: (my + 0.5 - r0) * PX - glowR, width: glowR * 2, height: glowR * 2 }}
      />
      {built.twinkles.map((s) => (
        <i
          key={`${s.x}.${s.y}`}
          className={s.plus ? "st-twk plus" : "st-twk"}
          style={{ ...at(s.x, s.y), background: s.color, animationDuration: `${s.dur.toFixed(2)}s`, animationDelay: `${s.delay.toFixed(2)}s` }}
        />
      ))}
      {clouds.map((c) => (
        <svg
          key={c.k}
          className={`st-cl ${c.k}`}
          style={box(c.x, c.y, c.rows[0].length, c.rows.length)}
          viewBox={`0 0 ${c.rows[0].length} ${c.rows.length}`}
          shapeRendering="crispEdges"
        >
          <Pixels rows={c.rows} pal={CLOUD_PAL} />
        </svg>
      ))}
      {built.lights.map((s) => (
        <i key={`${s.x}.${s.y}`} className="st-red" style={{ ...at(s.x, s.y), animationDelay: `${s.delay.toFixed(2)}s` }} />
      ))}
      {built.shimmer.map((group, k) => (
        <svg
          key={k}
          className={`st-shim s${k}`}
          style={box(x0, y0, x1 - x0, y1 - y0)}
          viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`}
          shapeRendering="crispEdges"
        >
          {group}
        </svg>
      ))}

      <div
        className="st-roofwrap"
        style={{ ...box(c0, roofTop, c1 - c0, r1 - roofTop), transform: roof ? "none" : `translateY(${(r1 - roofTop + 4) * PX}px)` }}
      >
        <svg
          className="st-wl"
          viewBox={`${c0} ${roofTop} ${c1 - c0} ${r1 - roofTop}`}
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
        >
          <defs>
            <pattern id="brick" width="12" height="6" patternUnits="userSpaceOnUse">
              <rect width="12" height="6" fill="#2A2553" />
              <rect width="12" height="1" fill="#211D47" />
              <rect y="3" width="12" height="1" fill="#211D47" />
              <rect x="0" y="1" width="1" height="2" fill="#211D47" />
              <rect x="6" y="4" width="1" height="2" fill="#211D47" />
              <rect x="2" y="1" width="3" height="1" fill="#312B5E" />
              <rect x="8" y="4" width="3" height="1" fill="#312B5E" />
            </pattern>
            <linearGradient id="roofFade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#05040F" stopOpacity="0" />
              <stop offset="1" stopColor="#05040F" stopOpacity="0.78" />
            </linearGradient>
          </defs>
          {built.roof}
        </svg>
        <svg
          className="st-neon"
          style={{ left: (L.sign + 1 - c0) * PX, top: (L.roof - 20 - roofTop) * PX, width: 26 * PX, height: 14 * PX }}
          viewBox={`${L.sign + 1} ${L.roof - 20} 26 14`}
          shapeRendering="crispEdges"
        >
          <defs>
            <filter id="neonGlow" x="-40%" y="-80%" width="180%" height="260%">
              <feGaussianBlur stdDeviation="1.3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g filter="url(#neonGlow)">
            <Pixels rows={neonRows()} pal={{ n: "#FF7A45" }} x={L.sign + 3} y={L.roof - 18} />
          </g>
        </svg>
        <i className="st-red" style={{ left: (L.antenna - c0) * PX, top: (L.roof - 35 - roofTop) * PX }} />
      </div>

      <i className="st-moodlay" />
      <i className="st-shoot a" />
      <i className="st-shoot b" />
    </div>
  );
});
