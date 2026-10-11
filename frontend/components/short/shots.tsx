"use client";

import { memo, useMemo, type CSSProperties, type ReactNode } from "react";
import { CLAWD, CLAWD_BLINK, DEV_SIT, DEV_SIT_BLINK, EMOTES, MUG, Sprite } from "../story/pixel";
import { World, worldExtent } from "../story/World";
import {
  blinking,
  camAt,
  clamp,
  EASE,
  faceAt,
  hash,
  mouthAt,
  ramp,
  speaking,
  type Plan,
  type PlanShot,
} from "./film";
import { CLAWD_AT, clawdFace, clawdSmallHappy, DEV_AT, devFace, type Face } from "./sprites";

// Every shot is a pure function of the plan and the time T (seconds). The
// stage is 1080×1920; a shot's camera moves a layer under a fixed frame, and
// background layers move less than the subject (parallax), like a real lens.

export interface ShotProps {
  plan: Plan;
  shot: PlanShot;
  T: number;
}
type Cam = { z: number; x: number; y: number };

// ── where the close-up portraits sit on the stage ──
const CL = { px: 22, x: 56, y: 470 };
const DV = { px: 26, x: 124, y: 290 };
export const CLAWD_EYES: [number, number] = [CL.x + CLAWD_AT.eyesCenter[0] * CL.px, CL.y + CLAWD_AT.eyesCenter[1] * CL.px];
export const DEV_EYES: [number, number] = [DV.x + DEV_AT.eyesCenter[0] * DV.px, DV.y + (DEV_AT.eyesCenter[1] + 0.5) * DV.px];
const DEV_EYE_L: [number, number] = [DV.x + (DEV_AT.eyeL[0] + 2) * DV.px, DV.y + (DEV_AT.eyeL[1] + 1.5) * DV.px];
const ROOF_Y = CL.y + 33.5 * CL.px; // the parapet Claude stands on, in its close-ups

// ── camera ──
function shotCam(shot: PlanShot, T: number, anchors: Record<string, [number, number]>, drift = 2.6): Cam {
  const local = T - shot.start;
  const c = camAt(shot.cam, local, shot.end - shot.start, anchors);
  // a little handheld life, smaller when zoomed in
  let x = c.x + ((Math.sin(T * 0.83) * 0.6 + Math.sin(T * 1.91 + 1) * 0.4) * drift) / c.z;
  let y = c.y + ((Math.sin(T * 0.67 + 2) * 0.6 + Math.sin(T * 1.37) * 0.4) * drift) / c.z;
  if (shot.tr === "smash" && local < 0.4) {
    const a = ((1 - local / 0.4) * 22) / c.z;
    x += Math.sin(local * 93) * a;
    y += Math.cos(local * 71) * a;
  }
  return { z: c.z, x, y };
}

function Layer({ cam, depth = 1, children, style }: { cam: Cam; depth?: number; children: ReactNode; style?: CSSProperties }) {
  const z = 1 + (cam.z - 1) * depth;
  const x = 540 + (cam.x - 540) * depth;
  const y = 960 + (cam.y - 960) * depth;
  return (
    <div className="sh-layer" style={{ ...style, transform: `translate3d(${(540 - x * z).toFixed(2)}px, ${(960 - y * z).toFixed(2)}px, 0) scale(${z.toFixed(4)})` }}>
      {children}
    </div>
  );
}

// ── backgrounds ──
const BOKEH = Array.from({ length: 20 }, (_, i) => {
  const warm = ["#FFC266", "#FF8A4C", "#FFD98A", "#FF6B6B"];
  const cool = ["#9ADFFF", "#B9A8FF", "#7FB7FF"];
  const pal = hash(i, 5) < 0.6 ? warm : cool;
  return {
    x: hash(i, 1) * 1200 - 60,
    y: 980 + hash(i, 2) * 560,
    r: 26 + hash(i, 3) * 64,
    c: pal[Math.floor(hash(i, 4) * pal.length)],
    o: 0.22 + hash(i, 6) * 0.32,
  };
});
const STARS = Array.from({ length: 46 }, (_, i) => ({ x: hash(i, 11) * 1080, y: hash(i, 12) * 900, s: hash(i, 13) < 0.15 ? 4 : 2, o: 0.35 + hash(i, 14) * 0.6 }));

const NightBg = memo(function NightBg({ warm = false }: { warm?: boolean }) {
  return (
    <div className={`sh-bg${warm ? " warm" : ""}`}>
      <i className="sh-sky" />
      {STARS.map((s, i) => (
        <i key={i} className="sh-star" style={{ left: s.x, top: s.y, width: s.s, height: s.s, opacity: s.o }} />
      ))}
      <i className="sh-moonglow" />
      <i className="sh-moon" />
      {BOKEH.map((b, i) => (
        <i
          key={`b${i}`}
          className="sh-bokeh"
          style={{ left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2, opacity: b.o, background: `radial-gradient(circle, ${b.c} 0%, ${b.c} 38%, transparent 70%)` }}
        />
      ))}
    </div>
  );
});

const Parapet = memo(function Parapet({ y }: { y: number }) {
  return (
    <div className="sh-parapet" style={{ top: y }}>
      <i className="cap" />
    </div>
  );
});

// ── the letter: SPEC.md ──
export function Doc({ style, glow = 1 }: { style?: CSSProperties; glow?: number }) {
  return (
    <div className="sh-doc" style={{ ...style, boxShadow: `0 0 ${60 + 70 * glow}px rgba(150, 225, 255, ${0.25 + 0.35 * glow}), 0 30px 60px rgba(0,0,0,.45)` }}>
      <div className="sh-doc-head">
        <b>SPEC.md</b>
        <span>read me first</span>
      </div>
      <p className="h">## Auth</p>
      <p>sessions live in cookies — not localStorage</p>
      <p className="h">## Access</p>
      <p>the admin panel is for admins only</p>
      <p className="h">## Grading</p>
      <p>teachers grade · students submit</p>
      <p className="h">## Why</p>
      <p className="why">so you never have to guess again.</p>
    </div>
  );
}

function Note({ text, color, x, y, r, since, w = 300 }: { text: string; color: string; x: number; y: number; r: number; since: number; w?: number }) {
  if (since < 0) return null;
  const p = clamp(since / 0.16);
  const s = 1 + (1 - EASE.out(p)) * 0.45;
  return (
    <div className="sh-note" style={{ left: x - w / 2, top: y, width: w, background: color, transform: `translate(0, -50%) rotate(${r + (1 - p) * 9}deg) scale(${s})` }}>
      {text}
    </div>
  );
}

// ── 1 · Claude, close up ─────────────────────────────────────────────────────
const NOTES_BACK = [
  { text: "COOKIES ✓\nnot localStorage", color: "#FF9EC7", x: 250, y: 470, r: -6 },
  { text: "ADMINS\nONLY", color: "#A6F28C", x: 840, y: 520, r: 5 },
  { text: "TEACHERS\nGRADE", color: "#FFB36B", x: 560, y: 300, r: -2 },
];

export function CuClaude({ plan, shot, T }: ShotProps) {
  const P = shot.props as { wake?: "dim" | "dark"; doc?: "reveal" | "front" | "glow"; reading?: boolean };
  const cam = shotCam(shot, T, { eyes: CLAWD_EYES });
  const line = speaking(plan, "claude", T);
  const lvl = line ? mouthAt(line, T) : 0;
  let f: Face = faceAt(shot, "claude", T, { eyes: "open" });
  if (["open", "sparkle", "soft", "smug", "down"].includes(f.eyes ?? "") && blinking(T, 3)) f = { ...f, eyes: "closed" };
  const mouth = line ? String(Math.max(1, lvl)) : (f.mouth ?? "0");
  const def = clawdFace({ ...f, mouth });

  const breathe = Math.sin(T * 2.2) * 0.006;
  const sy = 1 + breathe + lvl * 0.012;
  const sx = 1 - breathe * 0.5 - lvl * 0.004;
  const wake = shot.marks.wake ?? 0;
  // asleep: in the dark (after a reset), or just dimmed (the opening, where the first frame must read)
  const dark = P.wake ? (P.wake === "dim" ? 0.6 : 1) * (1 - ramp(T, wake - 0.02, 0.4)) : 0;
  const asleep = P.wake === "dim" && T < wake;
  const notice = shot.marks.notice;
  const docIn = P.doc === "reveal" && notice != null ? ramp(T, notice - 0.1, 0.7, "out") : P.doc ? 1 : 0;
  const docLight = P.doc ? docIn * (P.doc === "front" ? 1 : 0.75) : 0;

  return (
    <div className="sh-shot">
      <Layer cam={cam} depth={0.32}>
        <NightBg />
      </Layer>
      <Layer cam={cam}>
        <Parapet y={ROOF_Y} />
        <div className="sh-portrait" style={{ left: CL.x, top: CL.y, transform: `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` }}>
          <Sprite def={def} px={CL.px} />
          {P.reading && f.eyes === "down" && <EyeGlints T={T} />}
        </div>
        {docLight > 0 && <i className="sh-doclight" style={{ opacity: docLight }} />}
        {P.doc === "reveal" && docIn > 0 && <Doc style={{ left: 200, top: 1250 + (1 - docIn) * 700, transform: "rotate(-3deg) scale(1.05)" }} glow={docIn} />}
        {P.doc === "front" && (
          <>
            {/* focus is on Claude: the letter in the foreground is out of focus */}
            <Doc style={{ left: 130, top: 1330, transform: "rotate(-2deg) scale(1.25)", transformOrigin: "50% 0", filter: "blur(3.5px) brightness(0.92)" }} glow={0.9} />
            {NOTES_BACK.map((n, i) => {
              const at = shot.marks[`chip${i}`];
              return at == null ? null : <Note key={i} {...n} since={T - at} w={270} />;
            })}
          </>
        )}
      </Layer>
      {dark > 0 && <i className="sh-black" style={{ opacity: dark }} />}
      {asleep && (
        <div className="sh-zz">
          <Sprite def={EMOTES.z} px={10} />
        </div>
      )}
    </div>
  );
}

/** Lines of the letter, sliding across Claude's eyes as it reads. */
function EyeGlints({ T }: { T: number }) {
  const bars = [0, 1, 2].map((k) => ((T * 46 + k * 37) % 110) - 10);
  const eye = (x: number) => (
    <div className="sh-glint" style={{ left: x * CL.px, top: (CLAWD_AT.eyeL[1] + 2) * CL.px, width: 4 * CL.px, height: 5 * CL.px }}>
      {bars.map((b, i) => (
        <i key={i} style={{ top: b, width: 40 + ((i * 23) % 40) }} />
      ))}
    </div>
  );
  return (
    <>
      {eye(CLAWD_AT.eyeL[0])}
      {eye(CLAWD_AT.eyeR[0])}
    </>
  );
}

// ── 2 · you, close up ────────────────────────────────────────────────────────
export function CuDev({ plan, shot, T }: ShotProps) {
  const P = shot.props as { clock?: string; mugs?: number; twitch?: boolean; glow?: number };
  const cam = shotCam(shot, T, { eyes: DEV_EYES, eyeL: DEV_EYE_L }, P.twitch ? 1 : 2.6);
  const line = speaking(plan, "dev", T);
  const lvl = line ? mouthAt(line, T) : 0;
  let f: Face = faceAt(shot, "dev", T, { eyes: "half", brows: "low", bags: true, mouth: "flat" });
  const local = T - shot.start;
  if (P.twitch) {
    // the eye goes: three bursts of twitching, the brow jumping with it
    const burst = [0.32, 0.78, 1.2].some((b) => local > b && local < b + 0.2);
    const flick = burst && Math.floor(local * 26) % 2 === 0;
    f = { ...f, eyes: "half", eyeL: flick ? "closed" : "half", brows: burst ? (flick ? "cross" : "low") : "low" };
  } else if (["open", "half", "down"].includes(f.eyes ?? "") && blinking(T, 7)) f = { ...f, eyes: "closed" };
  const mouth = line ? (lvl === 0 ? "flat" : String(lvl)) : (f.mouth ?? "flat");
  const def = devFace({ ...f, mouth });
  const glow = P.glow ?? 0.5;
  const mugs = P.mugs ?? 3;

  return (
    <div className="sh-shot">
      <Layer cam={cam} depth={0.32}>
        <NightBg warm />
      </Layer>
      <Layer cam={cam}>
        <div className="sh-hoodie" style={{ left: DV.x, top: DV.y + 39 * DV.px, width: 32 * DV.px }} />
        <div className="sh-portrait" style={{ left: DV.x, top: DV.y, transform: `translateY(${-lvl * 1.5}px)` }}>
          <Sprite def={def} px={DV.px} />
        </div>
        <i className="sh-screenlight" style={{ opacity: 0.16 + glow * 0.22 }} />
      </Layer>
      <Layer cam={cam} depth={1.18}>
        <div className="sh-laptop">
          <span className="logo">&lt;/&gt;</span>
        </div>
        <div className="sh-mugs">
          {Array.from({ length: mugs }, (_, i) => (
            <div key={i} style={{ left: (i % 4) * 92 + (i >= 4 ? 46 : 0), top: i >= 4 ? -96 : 0 }}>
              <Sprite def={MUG} px={12} />
            </div>
          ))}
        </div>
      </Layer>
      {P.clock && !P.twitch && <div className="sh-clock">{P.clock}</div>}
    </div>
  );
}

// ── 3 · the tally on the wall ────────────────────────────────────────────────
const TALLY = (() => {
  const marks: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (let g = 0; g < 9; g++) {
    const gx = 150 + (g % 3) * 300;
    const gy = 560 + Math.floor(g / 3) * 250;
    for (let k = 0; k < 4; k++) {
      const x = gx + k * 38 + (hash(g * 5 + k, 3) - 0.5) * 8;
      marks.push({ x1: x, y1: gy + (hash(g * 5 + k, 4) - 0.5) * 10, x2: x + (hash(g * 5 + k, 5) - 0.5) * 12, y2: gy + 150 });
    }
    marks.push({ x1: gx - 22, y1: gy + 128, x2: gx + 4 * 38 + 4, y2: gy + 22 });
  }
  marks.push({ x1: 152, y1: 1310, x2: 150, y2: 1460 });
  return { marks, next: { x1: 192, y1: 1312, x2: 190, y2: 1462 } };
})();

const Wall = memo(function Wall() {
  return (
    <div className="sh-wall">
      <svg width="1400" height="2300" viewBox="0 0 1400 2300" shapeRendering="crispEdges">
        <defs>
          <pattern id="shBrick" width="144" height="72" patternUnits="userSpaceOnUse">
            <rect width="144" height="72" fill="#2A2553" />
            <rect width="144" height="10" fill="#1E1A45" />
            <rect y="36" width="144" height="10" fill="#1E1A45" />
            <rect x="0" y="10" width="10" height="26" fill="#1E1A45" />
            <rect x="72" y="46" width="10" height="26" fill="#1E1A45" />
            <rect x="22" y="14" width="34" height="6" fill="#342E66" />
            <rect x="94" y="50" width="34" height="6" fill="#342E66" />
          </pattern>
        </defs>
        <rect width="1400" height="2300" fill="url(#shBrick)" />
      </svg>
      <i className="sh-wallmoon" />
    </div>
  );
});

export function Tally({ shot, T }: ShotProps) {
  const at = shot.marks.stroke ?? shot.start;
  const n = TALLY.next;
  const cam = shotCam(shot, T, { wall: [540, 960], newMark: [(n.x1 + n.x2) / 2 + 120, (n.y1 + n.y2) / 2 - 140] }, 2);
  const p = ramp(T, at, 0.24, "inOut");
  const len = Math.hypot(n.x2 - n.x1, n.y2 - n.y1);
  const dust = T - at - 0.2;
  return (
    <div className="sh-shot">
      <Layer cam={cam}>
        <Wall />
      </Layer>
      <Layer cam={cam}>
        <p className="sh-chalktitle">times we&rsquo;ve met:</p>
        <svg className="sh-chalk" width="1080" height="1920" viewBox="0 0 1080 1920">
          {TALLY.marks.map((m, i) => (
            <g key={i}>
              <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} className="a" />
              <line x1={m.x1 + 3} y1={m.y1 + 4} x2={m.x2 + 3} y2={m.y2 - 2} className="b" />
            </g>
          ))}
          {p > 0 && (
            <line x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} className="a now" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
          )}
          {dust > 0 &&
            dust < 0.9 &&
            [0, 1, 2, 3, 4, 5].map((k) => (
              <rect
                key={k}
                x={n.x2 - 10 + (hash(k, 9) - 0.5) * 40 + dust * (hash(k, 8) - 0.5) * 60}
                y={n.y2 + dust * (60 + hash(k, 7) * 120) + 200 * dust * dust}
                width={6}
                height={6}
                fill="#E8E4F4"
                opacity={1 - dust / 0.9}
              />
            ))}
        </svg>
      </Layer>
    </div>
  );
}

// ── 5 · the info dump ────────────────────────────────────────────────────────
const DUMP = [
  { word: 0, text: "CLASSROOM\nAPP", color: "#FFE27A", x: 290, y: 480, r: -5 },
  { word: 2, text: "POSTGRES", color: "#8EE6FF", x: 760, y: 600, r: 4 },
  { word: 6, text: "LOGINS → COOKIES\n(NOT localStorage!!)", color: "#FF9EC7", x: 450, y: 790, r: 2, w: 420 },
  { word: 10, text: "ADMINS\nONLY", color: "#A6F28C", x: 830, y: 930, r: -4 },
  { word: 12, text: "TEACHERS\nGRADE", color: "#FFB36B", x: 280, y: 1030, r: 5 },
  { word: 14, text: "STUDENTS…", color: "#FFE27A", x: 690, y: 1150, r: -3 },
];

export function Notes({ plan, shot, T }: ShotProps) {
  const line = shot.lines[0];
  const local = T - shot.start;
  const dur = shot.end - shot.start;
  const prog = clamp(local / dur);
  const times = DUMP.map((d) => line?.words[d.word]?.[0] ?? shot.start + 99);
  let last = -1;
  times.forEach((t, i) => {
    if (T >= t) last = i;
  });
  // the camera snaps to each new note, and backs off as the wall fills up
  const from = last > 0 ? DUMP[last - 1] : { x: 540, y: 760 };
  const to = last >= 0 ? DUMP[last] : { x: 540, y: 760 };
  const k = last >= 0 ? ramp(T, times[last], 0.22, "out") : 0;
  const tx = from.x + (to.x - from.x) * k;
  const ty = from.y + (to.y - from.y) * k;
  const z = 1.5 - 0.48 * EASE.inOut(prog);
  const toward = 1 - 0.55 * EASE.inOut(prog);
  const hit = last >= 0 ? T - times[last] : 9;
  const shake = hit < 0.14 ? (1 - hit / 0.14) * 7 : 0;
  const cam: Cam = {
    z,
    x: 540 + (tx - 540) * toward + Math.sin(T * 80) * shake,
    y: 960 + (ty - 960) * toward + Math.cos(T * 67) * shake,
  };
  // the clock runs 2:47 → 5:51 while the notes go up
  const minutes = 2 * 60 + 47 + prog * 184;
  const ctx = 38 + prog * 62;
  void plan;
  return (
    <div className="sh-shot">
      <Layer cam={cam}>
        <Wall />
      </Layer>
      <Layer cam={cam}>
        <div className="sh-wallclock" style={{ left: 800, top: 290 }}>
          <i className="h" style={{ transform: `rotate(${((minutes / 60) % 12) * 30}deg)` }} />
          <i className="m" style={{ transform: `rotate(${(minutes % 60) * 6}deg)` }} />
        </div>
        {DUMP.map((d, i) => (
          <Note key={i} text={d.text} color={d.color} x={d.x} y={d.y} r={d.r} w={d.w} since={T - times[i]} />
        ))}
      </Layer>
      <div className="sh-context">
        <span>CONTEXT</span>
        <i>
          <b style={{ width: `${ctx}%`, background: ctx > 88 ? "linear-gradient(90deg,#FF6B33,#FF2D55)" : undefined }} />
        </i>
        <em>{Math.round(ctx)}%</em>
      </div>
    </div>
  );
}

// ── 6 · title card ───────────────────────────────────────────────────────────
export function Card({ shot, T }: ShotProps) {
  const local = T - shot.start;
  const text = (shot.props.text as string[]) ?? [];
  const pop = 0.6 + 0.4 * EASE.out(clamp(local / 0.22)) + Math.sin(clamp(local / 0.5) * Math.PI) * 0.06;
  const wob = Math.sin(local * 9) * 1.6 * (1 - clamp(local / 1.2));
  return (
    <div className="sh-shot sh-cardbg">
      <i className="sh-rays" style={{ transform: `translate(-50%, -50%) rotate(${local * 14}deg)` }} />
      <div className="sh-cardtext" style={{ transform: `translate(-50%, -50%) scale(${pop.toFixed(3)}) rotate(${wob.toFixed(2)}deg)` }}>
        {text.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
    </div>
  );
}

// ── 10 · SLC at work ─────────────────────────────────────────────────────────
const CMD = "npx @wewiselabs/slc";
const TERM = [
  { m: "l1", ok: "✓", text: "idea captured · classroom portal", c: "ok" },
  { m: "l2", ok: "⚠", text: "admin panel was public → locked", c: "warn" },
  { m: "l3", ok: "✓", text: "backend spec · 14 tasks", c: "ok" },
  { m: "l4", ok: "✓", text: "frontend spec · from the contract", c: "ok" },
];

export function Terminal({ shot, T }: ShotProps) {
  const M = shot.marks;
  const chars = Math.floor(ramp(T, M.type ?? 0, 0.8, "linear") * CMD.length);
  const doc = M.doc ?? 99;
  const out = ramp(T, doc, 0.38, "inOut");
  const docIn = ramp(T, doc + 0.12, 0.6, "out");
  const local = T - shot.start;
  const z = 1 + 0.05 * clamp(local / (shot.end - shot.start));
  const stamp = M.l2 != null ? T - M.l2 : -1;
  return (
    <div className="sh-shot sh-termbg">
      <i className="sh-grid" />
      <h3 className="sh-termtitle" style={{ opacity: 1 - out }}>
        <Words text="Write it down" at={shot.start + 0.05} T={T} />
        <Words text="once." at={shot.start + 0.32} T={T} className="g" />
      </h3>
      <div className="sh-term" style={{ opacity: 1 - out, transform: `translate(-50%, -50%) scale(${(z * (1 - out * 0.3)).toFixed(4)})` }}>
        <div className="bar">
          <i />
          <i />
          <i />
          <span>~/classroom</span>
        </div>
        <p className="cmd">
          <span className="ps">$</span> {CMD.slice(0, chars)}
          {chars < CMD.length && <span className="caret" />}
        </p>
        {TERM.map((l) => {
          const s = M[l.m] != null ? T - M[l.m] : -1;
          if (s < 0) return null;
          return (
            <p key={l.m} className={`row ${l.c}`} style={{ opacity: clamp(s / 0.12), transform: `translateY(${(1 - EASE.out(clamp(s / 0.2))) * 16}px)` }}>
              <b>{l.ok}</b> {l.text}
            </p>
          );
        })}
        {stamp >= 0 && (
          <div className="sh-stamp" style={{ transform: `rotate(-9deg) scale(${(1 + (1 - EASE.out(clamp(stamp / 0.14))) * 0.9).toFixed(3)})`, opacity: clamp(stamp / 0.06) }}>
            SCRUTINIZED
          </div>
        )}
        <p className="tag">reviewed like a principal engineer · specs, never code</p>
      </div>
      {docIn > 0 && <Doc style={{ left: 220, top: 640 + (1 - docIn) * 300, transform: `scale(${(0.82 + 0.28 * docIn).toFixed(3)})`, opacity: docIn }} glow={docIn} />}
    </div>
  );
}

// ── 11 · a new session ───────────────────────────────────────────────────────
export function Reset({ shot, T }: ShotProps) {
  const local = T - shot.start;
  const off = shot.marks.off ?? shot.end;
  const k = T - off;
  const sy = k < 0 ? 1 : Math.max(0.004, 1 - EASE.in(clamp(k / 0.16)));
  const sx = k < 0.16 ? 1 : Math.max(0, 1 - EASE.in(clamp((k - 0.16) / 0.12)));
  const f = Math.floor(local * 30);
  return (
    <div className="sh-shot sh-black-bg">
      {sx > 0 && (
        <div className="sh-crt" style={{ transform: `scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`, filter: k > 0 ? "brightness(2.2)" : undefined }}>
          <div className="sh-termbg sh-fill">
            <Doc style={{ left: 220, top: 640, transform: `translateX(${(hash(f, 3) - 0.5) * 40}px) scale(1.1)` }} glow={1} />
          </div>
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} className="sh-slice" style={{ top: hash(f * 7 + i, 1) * 1920, height: 30 + hash(f * 7 + i, 2) * 120, transform: `translateX(${(hash(f * 7 + i, 4) - 0.5) * 160}px)` }} />
          ))}
          <p className="sh-glitchtext" data-text="NEW SESSION · CONTEXT CLEARED">
            NEW SESSION · CONTEXT CLEARED
          </p>
        </div>
      )}
    </div>
  );
}

// ── 16 · the two of them, under the moon ─────────────────────────────────────
const EXTENT = worldExtent("portrait", { left: 0, right: 0, top: 0, bottom: 0 });
const WK = 1.2; // the film's portrait world is 900×1600; the short is 1080×1920
const W_ROOF = 226 * 5;
const DUO = {
  dev: { px: 6.5, x: 280, seat: 30 },
  claude: { px: 6.5, x: 520 },
};
const CLAWD_HAPPY = clawdSmallHappy(CLAWD);

function Rooftop({ plan, shot, T, laughAt, askAt }: ShotProps & { laughAt?: number; askAt?: number }) {
  const devLine = speaking(plan, "dev", T);
  const clLine = speaking(plan, "claude", T);
  const laughing = laughAt != null && T >= laughAt;
  const dB = devLine ? mouthAt(devLine, T) * 2 : 0;
  const cB = clLine ? mouthAt(clLine, T) * 2.5 : 0;
  const hop = laughing ? Math.abs(Math.sin((T - laughAt!) * 9)) * 10 * Math.max(0, 1 - (T - laughAt!) / 1.4) : 0;
  const devBlink = blinking(T, 5);
  const clBlink = blinking(T, 2);
  const devTop = W_ROOF - DUO.dev.seat * DUO.dev.px;
  const clTop = W_ROOF - 20 * DUO.claude.px;
  const ask = askAt != null ? T - askAt : -1;
  const love = laughAt != null ? T - laughAt : -1;
  void shot;
  return (
    <div className="sh-world" style={{ transform: `scale(${WK})` }}>
      <World orient="portrait" extent={EXTENT} roof mood="calm" />
      <div className="sh-sprite" style={{ left: 110, top: W_ROOF - 8 * 6.5 }}>
        <Sprite def={MUG} px={6.5} />
      </div>
      <div className="sh-sprite" style={{ left: DUO.dev.x - 15 * DUO.dev.px, top: devTop - dB - hop * 0.6 }}>
        <Sprite def={DEV_SIT} px={DUO.dev.px} />
        {devBlink && !laughing && (
          <div className="sh-over">
            <Sprite def={DEV_SIT_BLINK} px={DUO.dev.px} />
          </div>
        )}
      </div>
      <div className="sh-sprite" style={{ left: DUO.claude.x - 18 * DUO.claude.px, top: clTop - cB - hop }}>
        <Sprite def={laughing ? CLAWD_HAPPY : CLAWD} px={DUO.claude.px} />
        {clBlink && !laughing && (
          <div className="sh-over">
            <Sprite def={CLAWD_BLINK} px={DUO.claude.px} />
          </div>
        )}
      </div>
      {ask >= 0 && ask < 1.6 && (
        <div className="sh-sprite" style={{ left: DUO.claude.x - 30, top: clTop - 90 - EASE.out(clamp(ask / 0.2)) * 14, opacity: clamp((1.6 - ask) / 0.25) }}>
          <Sprite def={EMOTES["?"]} px={5.5} />
        </div>
      )}
      {love >= 0 && (
        <div className="sh-sprite" style={{ left: (DUO.dev.x + DUO.claude.x) / 2 - 33, top: devTop - 70 - love * 40, opacity: clamp((1.9 - love) / 0.4) }}>
          <Sprite def={EMOTES["♥"]} px={5.5} />
        </div>
      )}
    </div>
  );
}

export function Two(props: ShotProps) {
  const { shot, T } = props;
  const duo: [number, number] = [((DUO.dev.x + DUO.claude.x) / 2) * WK, (W_ROOF - 40) * WK];
  const cam = shotCam(shot, T, { duo }, 1.5);
  return (
    <div className="sh-shot">
      <Layer cam={cam}>
        <Rooftop {...props} laughAt={shot.marks.laugh} askAt={shot.marks.ask} />
      </Layer>
    </div>
  );
}

// ── 17 · end card ────────────────────────────────────────────────────────────
function Words({ text, at, T, className }: { text: string; at: number; T: number; className?: string }) {
  return (
    <span className={className}>
      {text.split(" ").map((w, i) => {
        const p = ramp(T, at + i * 0.09, 0.5, "out");
        return (
          <span key={i} className="sh-word" style={{ opacity: p, filter: p < 1 ? `blur(${((1 - p) * 10).toFixed(1)}px)` : undefined, transform: `translateY(${((1 - p) * 26).toFixed(1)}px)` }}>
            {w}{" "}
          </span>
        );
      })}
    </span>
  );
}

export function End(props: ShotProps) {
  const { shot, T } = props;
  const local = T - shot.start;
  const fade = clamp((shot.end - T) / 0.7);
  const s = shot.start;
  const pill = ramp(T, s + 1.15, 0.5);
  const url = ramp(T, s + 1.45, 0.5);
  const world = useMemo(() => ({ z: 1, x: 540, y: 960 }), []);
  return (
    <div className="sh-shot" style={{ opacity: fade }}>
      <Layer cam={{ ...world, z: 1 + local * 0.012 }}>
        <Rooftop {...props} laughAt={s - 5} />
      </Layer>
      <i className="sh-endshade" />
      <div className="sh-end">
        <p className="kick" style={{ opacity: ramp(T, s + 0.1, 0.5) }}>
          SLC · Spec Language for Cognition
        </p>
        <h2>
          <Words text="Your AI forgets." at={s + 0.2} T={T} className="l1" />
          <Words text="Your spec doesn't." at={s + 0.62} T={T} className="l2" />
        </h2>
        <p className="pill" style={{ opacity: pill, transform: `translateY(${(1 - pill) * 20}px)` }}>
          <span>$</span> npx @wewiselabs/slc
        </p>
        <p className="url" style={{ opacity: url }}>
          slc.wewiselabs.com
        </p>
      </div>
      <p className="sh-legal" style={{ opacity: url * 0.8 }}>
        Claude Code is a product of Anthropic. SLC is an independent project by WeWise Labs.
      </p>
    </div>
  );
}

export const SHOTS = {
  cuClaude: CuClaude,
  cuDev: CuDev,
  tally: Tally,
  notes: Notes,
  card: Card,
  terminal: Terminal,
  reset: Reset,
  two: Two,
  end: End,
} as const;
