"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Glass, Liquid, Win, TL, printLines, typeInto, countUp, cx } from "./ui";
import {
  Pixels,
  Sprite,
  DEV_SIT,
  DEV_SIT_BLINK,
  CLAWD,
  CLAWD_BLINK,
  EMOTES,
  MUG,
  DEV_FACE,
  DEV_FACE_BLINK,
  type Emote,
} from "./pixel";
import { IsoDefs, SpecTree, MissionStairs, MISSION, stairTop, Island, READ_ORDER, isoPt, type V3 } from "./iso";
import { sound } from "./audio";
import type { Orient, Who } from "./script";

export interface SceneProps {
  beat: number;
  o: Orient;
  speaker: Who | null;
  lineKey: string;
  ended: boolean;
  /** Rendering to video: nothing is clickable, so the end card shows a URL instead of buttons. */
  video: boolean;
  onReplay: () => void;
}

// A scene's choreography: an intro timeline when it mounts, then one timeline
// per dialogue line ("beat") as the director advances. Defined at module scope
// so they are stable; selectors are scoped to the scene root by gsap.context.
type Choreo = (tl: gsap.core.Timeline, o: Orient, el: HTMLElement) => void;

function useChoreo(
  root: RefObject<HTMLDivElement | null>,
  beat: number,
  o: Orient,
  intro: Choreo | null,
  beats: Array<Choreo | null>,
) {
  const ctx = useRef<gsap.Context | null>(null);
  const done = useRef(-1);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const c = gsap.context(() => {
      if (intro) intro(gsap.timeline(), o, el);
    }, el);
    ctx.current = c;
    done.current = -1;
    return () => {
      c.revert();
      ctx.current = null;
    };
  }, [root, o, intro]);
  useEffect(() => {
    const c = ctx.current;
    const el = root.current;
    if (!c || !el) return;
    while (done.current < beat) {
      const fn = beats[++done.current];
      if (fn) c.add(() => fn(gsap.timeline(), o, el));
    }
  }, [beat, beats, o, root]);
}

const sfxAt = (tl: gsap.core.Timeline, name: Parameters<typeof sound.sfx>[0], at: number) =>
  tl.call(() => sound.sfx(name), [], at);

// ── the duo on the rooftop ───────────────────────────────────────────────────
const DUO = {
  landscape: {
    center: { dev: [590, 465], claude: [790, 510], mug: [555, 570] },
    left: { dev: [408, 465], claude: [588, 510], mug: [374, 570] },
  },
  portrait: {
    center: { dev: [220, 985], claude: [430, 1030], mug: [185, 1090] },
    left: { dev: [220, 985], claude: [430, 1030], mug: [185, 1090] },
  },
} as const;
const EMO_KINDS: Emote[] = ["!", "?", "…", "♥"];

function emote(tl: gsap.core.Timeline, who: Who, k: Emote, at: number, hold = 2.1) {
  const sel = `.duo-emo[data-who="${who}"][data-k="${k}"]`;
  tl.fromTo(
    sel,
    { opacity: 0, scale: 0.2, y: 16 },
    { opacity: 1, scale: 1, y: 0, duration: 0.42, ease: "back.out(3)", transformOrigin: "30% 100%" },
    at,
  );
  sfxAt(tl, "pop", at);
  tl.to(sel, { opacity: 0, y: -12, duration: 0.3, ease: "power2.in" }, at + hold);
}

export function Duo({
  o,
  variant = "center",
  speaker,
  lineKey,
}: {
  o: Orient;
  variant?: "center" | "left";
  speaker: Who | null;
  lineKey: string;
}) {
  const p = DUO[o][variant];
  const root = useRef<HTMLDivElement>(null);
  // A small physical reaction whenever a character starts a line.
  useEffect(() => {
    const el = root.current?.querySelector(speaker === "dev" ? ".duo-dev" : ".duo-claude");
    if (!speaker || !el) return;
    const tw =
      speaker === "dev"
        ? gsap.fromTo(el, { y: 0 }, { y: -7, duration: 0.13, yoyo: true, repeat: 1, ease: "power1.out" })
        : gsap.fromTo(
            el,
            { scaleX: 1, scaleY: 1 },
            {
              keyframes: [
                { scaleX: 1.1, scaleY: 0.86, duration: 0.09 },
                { scaleX: 0.95, scaleY: 1.1, duration: 0.12 },
                { scaleX: 1, scaleY: 1, duration: 0.18 },
              ],
              transformOrigin: "50% 100%",
            },
          );
    return () => {
      tw.kill();
    };
  }, [speaker, lineKey]);

  return (
    <div className="duo" ref={root}>
      <div className="duo-glow" style={{ left: p.dev[0] - 60, top: p.dev[1] - 10 }} />
      <div className="duo-mug" style={{ left: p.mug[0], top: p.mug[1] }}>
        <i className="stm a" />
        <i className="stm b" />
        <i className="stm c" />
        <Sprite def={MUG} px={5} />
      </div>
      <div className="duo-dev" style={{ left: p.dev[0], top: p.dev[1] }}>
        <Sprite def={DEV_SIT} px={5} label="Shahabuddin in pixel art, on a laptop">
          <Pixels rows={DEV_SIT_BLINK.rows} pal={DEV_SIT_BLINK.pal} className="st-lid" />
        </Sprite>
      </div>
      <div className="duo-claude" style={{ left: p.claude[0], top: p.claude[1] }}>
        <Sprite def={CLAWD} px={5} label="Claude Code in pixel art">
          <Pixels rows={CLAWD_BLINK.rows} pal={CLAWD_BLINK.pal} className="st-lid lid-b" />
        </Sprite>
      </div>
      {EMO_KINDS.map((k) => (
        <Fragment key={k}>
          <div className="duo-emo" data-who="dev" data-k={k} style={{ left: p.dev[0] + 112, top: p.dev[1] - 44 }}>
            <Sprite def={EMOTES[k]} px={5} />
          </div>
          <div className="duo-emo" data-who="claude" data-k={k} style={{ left: p.claude[0] + 152, top: p.claude[1] - 56 }}>
            <Sprite def={EMOTES[k]} px={5} />
          </div>
        </Fragment>
      ))}
    </div>
  );
}

// ── 01 · 2:13 AM ─────────────────────────────────────────────────────────────
const OPEN_INTRO: Choreo = (tl) => {
  sfxAt(tl, "sparkle", 0.1);
  sfxAt(tl, "impact", 0.55);
  tl.fromTo(".op-rule", { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: "expo.out" }, 0.85);
  tl.to(".op-title", { opacity: 0, y: -46, filter: "blur(14px)", duration: 0.75, ease: "power2.in" }, 3.05);
  sfxAt(tl, "whoosh", 3.05);
};
const OPEN_BEATS: Array<Choreo | null> = [
  (tl) => {
    emote(tl, "dev", "!", 0.15);
    tl.fromTo(".duo-glow", { opacity: 0.6 }, { opacity: 1, duration: 0.22, yoyo: true, repeat: 3 }, 0.1);
  },
  (tl) => emote(tl, "claude", "?", 0.1),
  (tl) => emote(tl, "dev", "…", 0.15, 2.4),
  (tl) => emote(tl, "claude", "!", 0.3),
];

export function SceneOpen({ beat, o, speaker, lineKey }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, OPEN_INTRO, OPEN_BEATS);
  return (
    <div className="st-scene sc-open" ref={root} data-o={o}>
      <div className="op-title">
        <p className="op-eyebrow">
          <Liquid text="WEWISE LABS PRESENTS" delay={0.1} stagger={0.014} blur={6} rise={40} />
        </p>
        <h1 className="op-h1">
          <Liquid text="Specs, not vibes." grad="moon" delay={0.4} stagger={0.02} />
        </h1>
        <i className="op-rule" />
        <p className="op-sub">
          <Liquid text="A builder, an AI agent, and one long night under the moon." by="words" delay={1.05} stagger={0.04} />
        </p>
      </div>
      <Duo o={o} speaker={speaker} lineKey={lineKey} />
    </div>
  );
}

// ── 02 · The drift ───────────────────────────────────────────────────────────
const BUBBLES = [
  { who: "you", day: "day 1", text: "Auth is a JWT in an httpOnly cookie. Remember that." },
  { who: "agent", day: "day 4", text: "Done! Storing the token in localStorage.", tag: "drift" },
  { who: "you", day: "day 9", text: "Wait… which database did we pick?" },
  { who: "agent", day: "day 12", text: "Created /api/v2/grades (assumed).", tag: "invented" },
  { who: "you", day: "day 17", text: "Okay. Let me re-explain the whole project…" },
];

const DRIFT_INTRO: Choreo = (tl) => {
  tl.fromTo(".dr-meter", { opacity: 0, y: -20 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.1);
  tl.fromTo(".dr-fill", { scaleX: 0.08 }, { scaleX: 0.66, duration: 2.4, ease: "power1.inOut" }, 0.3);
  tl.fromTo(
    ".dr-b",
    { opacity: 0, y: 26, scale: 0.94 },
    { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(1.8)", stagger: 0.4 },
    0.35,
  );
  for (let i = 0; i < BUBBLES.length; i++) sfxAt(tl, "tick", 0.35 + i * 0.4);
};
const DRIFT_BEATS: Array<Choreo | null> = [
  (tl, _o, el) => {
    tl.to(".dr-fill", { scaleX: 1, duration: 1.1, ease: "power2.in" }, 0);
    tl.call(() => el.querySelector(".dr-meter")?.classList.add("is-full"), [], 1.1);
    tl.to(".dr-b.b0, .dr-b.b1", { opacity: 0.14, y: -8, duration: 0.9, stagger: 0.3, ease: "power2.out" }, 1.15);
    tl.fromTo(".dr-forgot", { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.5 }, 1.2);
  },
  (tl, _o, el) => {
    tl.fromTo(".dr-chart", { opacity: 0 }, { opacity: 1, duration: 0.4 }, 0);
    tl.fromTo(".dr-intent", { strokeDashoffset: 620 }, { strokeDashoffset: 0, duration: 1.0, ease: "power2.out" }, 0.1);
    tl.fromTo(".dr-built", { strokeDashoffset: 720 }, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut" }, 0.45);
    tl.fromTo(".dr-gap", { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.5);
    tl.fromTo(".dr-gaplab", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2.5)", transformOrigin: "50% 50%" }, 1.9);
    tl.fromTo(".dr-count", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4 }, 0.5);
    countUp(tl, el.querySelector(".dr-n"), 14, 0.6, 2.4);
  },
  (tl, _o, el) => {
    tl.call(() => {
      sound.sfx("glitch");
      el.classList.add("is-glitch");
    }, [], 0);
    tl.to(".dr-meter, .dr-chat, .dr-chart, .dr-count", { opacity: 0.07, duration: 0.35, ease: "power2.in" }, 0.2);
    tl.call(() => el.classList.remove("is-glitch"), [], 0.5);
    tl.fromTo(".dr-big", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 0.3);
    tl.fromTo(".dr-strike", { scaleX: 0 }, { scaleX: 1, duration: 0.32, ease: "power3.inOut" }, 0.82);
    sfxAt(tl, "whoosh", 0.82);
    sfxAt(tl, "impact", 1.1);
  },
];

export function SceneDrift({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, DRIFT_INTRO, DRIFT_BEATS);
  return (
    <div className="st-scene sc-drift" ref={root} data-o={o}>
      <Glass className="dr-meter" tint="plain">
        <span className="dr-mlab">context window</span>
        <span className="dr-bar">
          <i className="dr-fill" />
        </span>
        <span className="dr-forgot">earlier messages forgotten</span>
      </Glass>
      <div className="dr-chat">
        {BUBBLES.map((b, i) => (
          <Glass key={i} className={cx("dr-b", `b${i}`, b.who === "you" ? "is-you" : "is-agent")} tint={b.who === "you" ? "violet" : "clay"}>
            <span className="dr-who">
              {b.who === "you" ? "you" : "agent"} · {b.day}
            </span>
            <span className="dr-t">{b.text}</span>
            {b.tag && <span className="dr-tag">{b.tag}</span>}
          </Glass>
        ))}
      </div>
      <svg className="dr-chart" viewBox="0 0 660 440" aria-hidden>
        <defs>
          <linearGradient id="dr-g" x1="0" x2="1">
            <stop offset="0" stopColor="#FF8AD8" />
            <stop offset="1" stopColor="#FF2D55" />
          </linearGradient>
          <pattern id="dr-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="3" height="8" fill="#FF2D55" opacity="0.38" />
          </pattern>
        </defs>
        <line x1="40" y1="400" x2="640" y2="400" stroke="rgba(255,255,255,0.18)" />
        {["day 1", "week 1", "week 2", "week 3"].map((t, i) => (
          <text key={t} x={40 + i * 200} y={428} className="dr-ax" textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}>
            {t}
          </text>
        ))}
        <path className="dr-gap" d="M40,200 L640,200 L640,355 C380,250 240,200 40,200 Z" fill="url(#dr-hatch)" />
        <path className="dr-intent" d="M40,200 L640,200" stroke="#FFF1C9" strokeWidth="3" fill="none" strokeDasharray="620" />
        <path className="dr-built" d="M40,200 C240,200 380,250 640,355" stroke="url(#dr-g)" strokeWidth="4.5" fill="none" strokeDasharray="720" strokeLinecap="round" />
        <text x="640" y="182" textAnchor="end" className="dr-lab">
          what you meant
        </text>
        <text x="632" y="386" textAnchor="end" className="dr-lab red">
          what got built
        </text>
        <g className="dr-gaplab">
          <line x1="560" y1="210" x2="560" y2="312" stroke="#FF8AD8" strokeWidth="2" strokeDasharray="4 4" />
          <text x="546" y="268" textAnchor="end" className="dr-drift">
            drift
          </text>
        </g>
      </svg>
      <div className="dr-count">
        re-explained ×<b className="dr-n">0</b>
      </div>
      {beat >= 2 && (
        <div className="dr-big">
          <p className="dr-big1">
            <Liquid text="Vibes don't scale." delay={0.32} stagger={0.018} />
            <i className="dr-strike" />
          </p>
          <p className="dr-big2">
            <Liquid text="Specs do." grad="ember" delay={1.05} stagger={0.03} />
          </p>
        </div>
      )}
    </div>
  );
}

// ── 03 · One command ─────────────────────────────────────────────────────────
const PROVIDERS = [
  { name: "Claude Code", logo: "/logos/claude-code.svg", side: "l" },
  { name: "GitHub Copilot", logo: "/logos/github-copilot.svg", side: "l" },
  { name: "Cursor", logo: "/logos/cursor.svg", side: "l" },
  { name: "Codex", logo: "/logos/codex.svg", side: "l" },
  { name: "Anthropic API", side: "r" },
  { name: "OpenAI-compatible", side: "r" },
  { name: "OpenRouter", side: "r" },
  { name: "Ollama · on your laptop", side: "r" },
] as const;

const CMD_INTRO: Choreo = (tl, _o, el) => {
  tl.fromTo(".cm-win", { opacity: 0, y: 34, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, duration: 0.65, ease: "expo.out" }, 0.05);
  sfxAt(tl, "pop", 0.08);
  typeInto(tl, el.querySelector(".cm-typed"), "npx @wewiselabs/slc", 0.35, 30);
  sfxAt(tl, "keys", 1.05);
};
const CMD_BEATS: Array<Choreo | null> = [
  (tl) => {
    printLines(tl, ".cm-banner .st-tl, .cm-body", 0.15, 0.09);
    sfxAt(tl, "sparkle", 0.2);
    sfxAt(tl, "chime", 0.45);
  },
  (tl) => {
    printLines(tl, ".cm-q .st-tl", 0.1, 0.13);
    for (let i = 0; i < 6; i++) sfxAt(tl, "tick", 0.12 + i * 0.13);
    tl.fromTo(".cm-sel", { backgroundPosition: "100% 0" }, { backgroundPosition: "0% 0", duration: 0.9, ease: "power2.out" }, 0.6);
  },
  (tl) => {
    tl.fromTo(".cm-chip.l", { opacity: 0, x: -70, scale: 0.8 }, { opacity: 1, x: 0, scale: 1, duration: 0.6, ease: "back.out(2)", stagger: 0.1 }, 0.05);
    tl.fromTo(".cm-chip.r", { opacity: 0, x: 70, scale: 0.8 }, { opacity: 1, x: 0, scale: 1, duration: 0.6, ease: "back.out(2)", stagger: 0.1 }, 0.25);
    for (let i = 0; i < 4; i++) sfxAt(tl, "pop", 0.1 + i * 0.2);
  },
];

export function SceneCommand({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, CMD_INTRO, CMD_BEATS);
  return (
    <div className="st-scene sc-cmd" ref={root} data-o={o}>
      <Win title="~/wise-classrooms — zsh" className="cm-win" tint="violet">
        <TL tone="cmd">
          <span className="ps">$</span> <span className="cm-typed" />
          <i className="caret" />
        </TL>
        {/* The CLI's banner mascot, drawn as a column instead of box-drawing
            glyphs, which the Latin font subset doesn't carry. */}
        <div className="cm-banner">
          <div className="cm-mascot">
            <TL tone="brand">(•‿•)</TL>
            <span className="cm-body">
              <i />
            </span>
          </div>
          <div className="cm-lines">
            <TL tone="brand">S L C</TL>
            <TL tone="brand">Spec Language for Cognition</TL>
            <TL tone="brand">it writes specs, not vibes</TL>
            <TL tone="brand">wewise labs · bring your own AI</TL>
          </div>
        </div>
        <div className="cm-q">
          <TL tone="dim">┌  SLC spec generation</TL>
          <TL tone="dim">│</TL>
          <TL tone="info">◇  How should SLC reach your AI?</TL>
          <TL tone="ok" className="cm-sel">
            │  ● I use Claude Code / Copilot / a chat subscription (no API key)
          </TL>
          <TL tone="dim">│  ○ I have an API key</TL>
          <TL tone="dim">└</TL>
        </div>
      </Win>
      <div className="cm-chips">
        {PROVIDERS.map((p) => (
          <Glass key={p.name} className={cx("cm-chip", p.side)} tint="plain">
            {"logo" in p ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.logo} alt="" width={22} height={22} />
            ) : (
              <i className="cm-dot" />
            )}
            <span>{p.name}</span>
          </Glass>
        ))}
      </div>
    </div>
  );
}

// ── 04 · Scrutiny ────────────────────────────────────────────────────────────
const SCR_INTRO: Choreo = (tl) => {
  tl.fromTo(".sx-win", { opacity: 0, y: 30, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "expo.out" }, 0.05);
  sfxAt(tl, "pop", 0.08);
  printLines(tl, ".sx-a .st-tl", 0.35, 0.3);
  sfxAt(tl, "tick", 0.4);
  sfxAt(tl, "tick", 0.7);
};
const SCR_BEATS: Array<Choreo | null> = [
  (tl) => {
    tl.fromTo(".sx-posture", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.5, ease: "expo.out" }, 0.05);
    sfxAt(tl, "pop", 0.1);
    printLines(tl, ".sx-b .st-tl", 0.3, 0.14);
    for (let i = 0; i < 8; i++) sfxAt(tl, "tick", 0.32 + i * 0.14);
  },
  (tl, _o, el) => {
    tl.call(() => el.querySelector(".sx-hot")?.classList.add("is-hot"), [], 0.15);
    tl.fromTo(".sx-hot", { x: 0 }, { keyframes: { x: [-7, 7, -5, 5, -2, 0] }, duration: 0.45, ease: "none" }, 0.15);
    sfxAt(tl, "stamp", 0.15);
    tl.call(() => el.querySelector(".sx-fix")?.classList.add("is-lit"), [], 1.0);
  },
  (tl) => {
    tl.fromTo(".sx-diff", { opacity: 0, x: 50 }, { opacity: 1, x: 0, duration: 0.7, ease: "expo.out" }, 0.05);
    printLines(tl, ".sx-diff .st-tl", 0.45, 0.17);
    tl.fromTo(".sx-note", { opacity: 0, y: 14, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(2.2)" }, 1.75);
    sfxAt(tl, "pop", 1.75);
  },
];

export function SceneScrutiny({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, SCR_INTRO, SCR_BEATS);
  return (
    <div className="st-scene sc-scr" ref={root} data-o={o}>
      <Win title="~/wise-classrooms — slc" className="sx-win" tint="violet">
        <div className="sx-a">
          <TL tone="info">◇  What&apos;s the ambition for this app?  ›  Real project — may need to scale</TL>
          <TL tone="dim">
            <span className="spin">◐</span>  Scrutinizing your idea (feasibility, gaps, security, cost)…
          </TL>
        </div>
        <div className="sx-b">
          <TL tone="dim">┌  Scrutiny report</TL>
          <TL tone="warn">│  !  Good idea — needs repairs before specs.</TL>
          <TL tone="block" className="sx-hot">
            │  ✗ BLOCK [security]  The admin dashboard has no authentication
          </TL>
          <TL tone="ok" className="sx-fix">
            │     ↳ Gate every /admin route behind login + an admin role check
          </TL>
          <TL tone="warn">│  !  [compatibility]  SQLite won&apos;t survive multi-instance hosting</TL>
          <TL tone="ok">│     ↳ Use the hosted Postgres your platform offers</TL>
          <TL tone="note">│  ·  [cost]  Image uploads on serverless get pricey past ~10k users</TL>
          <TL tone="dim">└</TL>
        </div>
      </Win>
      <Glass className="sx-posture" tint="plain">
        <span className="sx-plab">posture</span>
        <span className="sx-seg">
          <span>hobby</span>
          <span className="on">growth</span>
          <span>business</span>
        </span>
      </Glass>
      <Win title="requirement.md — 2 changes" className="sx-diff" tint="mint">
        <TL tone="del">- Admins open /admin straight from the dashboard</TL>
        <TL tone="add">+ Every /admin route requires login + an admin role</TL>
        <TL tone="add">+ Database: hosted Postgres (multi-instance safe)</TL>
        <TL tone="add">+ ## Assumptions (recorded by SLC)</TL>
        <TL tone="dim">original kept at .slc/requirement.backup.md</TL>
      </Win>
      <Glass className="sx-note" tint="mint">
        Already solid? <b>Left exactly as you wrote it.</b>
      </Glass>
    </div>
  );
}

// ── 05 · The mission ─────────────────────────────────────────────────────────
const MI_GEO = {
  landscape: { s: 58, tx: 640, ty: 600 },
  portrait: { s: 44, tx: 170, ty: 1080 },
} as const;
const pillarTop = (o: Orient, i: number): [number, number] => {
  const g = MI_GEO[o];
  const [x, y] = stairTop(i, g.s);
  return [x + g.tx, y + g.ty];
};
const MARK_W = 36 * 2.4;
const MARK_H = 20 * 2.4;
const markerAt = (o: Orient, i: number): [number, number] => {
  const [x, y] = pillarTop(o, i);
  return [x - MARK_W / 2, y - MARK_H + 4];
};
function setStage(el: HTMLElement, i: number, state: "done" | "now" | "todo") {
  el.querySelectorAll(`.st-pil[data-k="${i}"], .mi-row[data-i="${i}"], .mi-tag[data-i="${i}"]`).forEach((n) => {
    n.classList.remove("is-done", "is-now", "is-todo");
    n.classList.add(`is-${state}`);
  });
}
function hop(tl: gsap.core.Timeline, o: Orient, to: number, at: number) {
  const [x, y] = markerAt(o, to);
  tl.to(".mi-marker", { x, duration: 0.55, ease: "power1.inOut" }, at);
  tl.to(".mi-marker", { y: y - 72, duration: 0.27, ease: "power2.out" }, at);
  tl.to(".mi-marker", { y, duration: 0.28, ease: "power2.in" }, at + 0.27);
  tl.fromTo(".mk-squash", { scaleX: 1.18, scaleY: 0.8 }, { scaleX: 1, scaleY: 1, duration: 0.3, ease: "back.out(3)" }, at + 0.55);
  sfxAt(tl, "pop", at + 0.55);
}

const MI_INTRO: Choreo = (tl, o, el) => {
  [0, 1, 2].forEach((i) => setStage(el, i, "done"));
  [3, 4, 5, 6].forEach((i) => setStage(el, i, "todo"));
  tl.fromTo(".mi-panel", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: "expo.out" }, 0.05);
  tl.fromTo(".st-pil", { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: 0.6, ease: "back.out(1.6)", stagger: { each: 0.07, from: "end" } }, 0.1);
  for (let i = 0; i < 7; i += 2) sfxAt(tl, "thunk", 0.35 + i * 0.07);
  tl.fromTo(".st-path", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.7);
  tl.fromTo(".mi-tag", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.05 }, 0.65);
  const [x, y] = markerAt(o, 2);
  tl.fromTo(".mi-marker", { opacity: 0, x, y: y - 120 }, { opacity: 1, y, duration: 0.55, ease: "bounce.out" }, 0.8);
  sfxAt(tl, "pop", 1.1);
};
const MI_BEATS: Array<Choreo | null> = [
  (tl, o, el) => {
    hop(tl, o, 3, 0.05);
    tl.call(() => setStage(el, 3, "now"), [], 0.6);
    tl.fromTo(".mi-gate", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2.4)" }, 0.7);
    sfxAt(tl, "pop", 0.7);
    tl.call(() => {
      el.querySelector(".mi-gate")?.classList.add("is-open");
      setStage(el, 3, "done");
      sound.sfx("chime");
    }, [], 1.95);
  },
  (tl, o, el) => {
    tl.to(".mi-gate", { opacity: 0, duration: 0.25 }, 0);
    hop(tl, o, 4, 0.05);
    tl.call(() => setStage(el, 4, "now"), [], 0.6);
    tl.fromTo(".mi-wait", { opacity: 0, y: 10, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.4, ease: "back.out(2)" }, 0.62);
    sfxAt(tl, "pop", 0.62);
    tl.to(".mi-wait", { opacity: 0, y: -8, duration: 0.25 }, 1.75);
    tl.call(() => setStage(el, 4, "done"), [], 1.75);
    hop(tl, o, 5, 1.8);
    tl.call(() => setStage(el, 5, "now"), [], 2.35);
    tl.fromTo(".mi-derive", { strokeDashoffset: 520 }, { strokeDashoffset: 0, duration: 0.8, ease: "power2.out" }, 2.1);
    sfxAt(tl, "whoosh", 2.1);
    tl.fromTo(".mi-dlab", { opacity: 0 }, { opacity: 1, duration: 0.35 }, 2.6);
  },
  (tl, o, el) => {
    tl.fromTo(".mi-keys", { opacity: 0, scale: 1.5, y: -10 }, { opacity: 1, scale: 1, y: 0, duration: 0.3, ease: "power4.in" }, 0.05);
    sfxAt(tl, "keys", 0.3);
    sfxAt(tl, "glitch", 0.36);
    tl.call(() => el.classList.add("is-halt"), [], 0.36);
    tl.to(".mi-keys", { opacity: 0, y: -12, duration: 0.25 }, 1.5);
    tl.call(() => el.classList.remove("is-halt"), [], 1.6);
    tl.fromTo(".mi-resume", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: "back.out(2)" }, 1.55);
    sfxAt(tl, "rise", 1.55);
    tl.call(() => setStage(el, 5, "done"), [], 1.85);
    hop(tl, o, 6, 1.9);
    tl.call(() => {
      setStage(el, 6, "done");
      sound.sfx("chime");
      sound.sfx("sparkle");
    }, [], 2.5);
  },
];

export function SceneMission({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, MI_INTRO, MI_BEATS);
  const g = MI_GEO[o];
  const L = o === "landscape" ? { w: 1600, h: 900 } : { w: 900, h: 1600 };
  const [d3x, d3y] = pillarTop(o, 3);
  const [d5x, d5y] = pillarTop(o, 5);
  const midX = (d3x + d5x) / 2;
  const midY = Math.min(d3y, d5y) - (o === "landscape" ? 120 : 96);
  const [gx, gy] = pillarTop(o, 3);
  const [wx, wy] = pillarTop(o, 4);
  return (
    <div className="st-scene sc-mi" ref={root} data-o={o}>
      <Glass className="mi-panel" tint="violet">
        <p className="mi-h">
          <b>✦ MISSION</b> — a validated spec tree, then handoff
        </p>
        {MISSION.map((m, i) => (
          <div key={m.label} className="mi-row" data-i={i}>
            <i className="mi-ic" />
            <span>{m.label}</span>
            {i === 3 && <em className="mi-here">◄ you are here</em>}
          </div>
        ))}
      </Glass>
      <svg className="mi-art" viewBox={`0 0 ${L.w} ${L.h}`} width={L.w} height={L.h} aria-hidden>
        <IsoDefs />
        <defs>
          <linearGradient id="mi-dg" x1="0" x2="1">
            <stop offset="0" stopColor="#FF9C6E" />
            <stop offset="1" stopColor="#8FB6FF" />
          </linearGradient>
        </defs>
        <g transform={`translate(${g.tx},${g.ty})`}>
          <MissionStairs s={g.s} />
        </g>
        <path
          className="mi-derive"
          d={`M${d3x},${d3y - 8} Q${midX},${midY} ${d5x},${d5y - 8}`}
          fill="none"
          stroke="url(#mi-dg)"
          strokeWidth={3}
          strokeDasharray="520"
          strokeDashoffset="520"
          strokeLinecap="round"
        />
        <text className="mi-dlab" x={midX - 70} y={midY - 4} textAnchor="middle">
          derived from the CONTRACT
        </text>
      </svg>
      {MISSION.map((m, i) => {
        const [x, y] = pillarTop(o, i);
        return (
          <span key={m.label} className="mi-tag" data-i={i} style={{ left: x, top: y - 100 }}>
            {o === "landscape" ? m.label : m.short}
          </span>
        );
      })}
      <div className="mi-marker">
        <div className="mk-squash">
          <Sprite def={CLAWD} px={2.4} />
        </div>
      </div>
      <Glass className="mi-gate" tint="clay" style={{ left: gx + 60, top: gy - 120 }}>
        <span className="g-wait">◆ review gate — waiting for you</span>
        <span className="g-open">✓ confirmed &amp; frozen</span>
      </Glass>
      <Glass className="mi-wait" tint="plain" style={{ left: wx - 520, top: wy - 140 }}>
        (－‿－) zZ &nbsp;take your time — I&apos;ll wait right here.
      </Glass>
      <div className="mi-keys">
        <span className="key">Ctrl</span>
        <span className="plus">+</span>
        <span className="key">C</span>
        <p>paused — state saved to .slc/mission.json</p>
      </div>
      <Glass className="mi-resume" tint="mint">
        $ slc &nbsp;→&nbsp; <b>Resume ▸ Handoff</b>
      </Glass>
    </div>
  );
}

// ── 06 · The spec tree ───────────────────────────────────────────────────────
const TR_GEO = {
  landscape: { s: 44, tx: 762, ty: 196 },
  portrait: { s: 38, tx: 417, ty: 470 },
} as const;
const BADGE_AT: Record<string, V3> = {
  SPEC: [5.0, 1.3, 3.75],
  CONTEXT: [1.45, 6.8, 1.35],
  CONSTRAINTS: [3.85, 6.8, 1.35],
  SECURITY: [6.25, 6.8, 1.35],
  MEMORY: [8.65, 6.8, 1.35],
  B_ARCH: [1.575, 3.375, 2.05],
  B_CONTRACT: [1.575, 4.775, 1.75],
  B_TASKS: [3.525, 4.775, 1.45],
};
const treeAt = (o: Orient, p: V3): [number, number] => {
  const g = TR_GEO[o];
  const [x, y] = isoPt(p[0], p[1], p[2], g.s);
  return [x + g.tx, y + g.ty];
};
const DROP_ORDER = ["SPEC", "BE", "B_ARCH", "B_PLAN", "B_CONTRACT", "B_TASKS", "FE", "F_ARCH", "F_PLAN", "F_CONTRACT", "F_TASKS", "CONTEXT", "CONSTRAINTS", "SECURITY", "MEMORY"];

const TR_INTRO: Choreo = (tl) => {
  tl.fromTo('.st-blk[data-k="BASE"]', { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.7, ease: "expo.out" }, 0.05);
  DROP_ORDER.forEach((k, i) => {
    const at = 0.3 + i * 0.08;
    tl.fromTo(`.st-blk[data-k="${k}"]`, { opacity: 0, y: -170 }, { opacity: 1, y: 0, duration: 0.5, ease: "back.out(1.5)" }, at);
    if (i % 2 === 0) sfxAt(tl, "thunk", at + 0.36);
  });
  tl.fromTo(".st-beam", { opacity: 0 }, { opacity: 1, duration: 0.8 }, 1.55);
  sfxAt(tl, "sparkle", 1.6);
  tl.fromTo(".tr-tag", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.1 }, 1.65);
};
const TR_BEATS: Array<Choreo | null> = [
  (tl, _o, el) => {
    READ_ORDER.forEach((k, i) => {
      const at = 0.15 + i * 0.42;
      tl.call(() => el.querySelector(`.st-blk[data-k="${k}"]`)?.classList.add("is-read"), [], at);
      tl.fromTo(`.tr-badge[data-k="${k}"]`, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(3)" }, at);
      sfxAt(tl, "tick", at);
    });
    tl.fromTo(".tr-handoff", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out" }, 0.25 + READ_ORDER.length * 0.42);
  },
  (tl) => {
    tl.fromTo(".tr-stamp", { opacity: 0, scale: 1.9, rotate: -16 }, { opacity: 1, scale: 1, rotate: -4, duration: 0.4, ease: "power4.in" }, 0.2);
    sfxAt(tl, "stamp", 0.58);
    tl.fromTo(".st-tree", { y: 0 }, { y: 5, duration: 0.05, yoyo: true, repeat: 3 }, 0.6);
    sfxAt(tl, "chime", 0.9);
    sfxAt(tl, "sparkle", 1.0);
    tl.fromTo(".tr-ci", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.45, ease: "back.out(2)" }, 1.1);
    sfxAt(tl, "pop", 1.1);
  },
];

export function SceneTree({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, TR_INTRO, TR_BEATS);
  const g = TR_GEO[o];
  const L = o === "landscape" ? { w: 1600, h: 900 } : { w: 900, h: 1600 };
  const be = treeAt(o, [2.55, 2.6, 2.15]);
  const fe = treeAt(o, [7.45, 2.6, 1.95]);
  return (
    <div className="st-scene sc-tree" ref={root} data-o={o}>
      <svg className="tr-art" viewBox={`0 0 ${L.w} ${L.h}`} width={L.w} height={L.h} aria-hidden>
        <IsoDefs />
        <g transform={`translate(${g.tx},${g.ty})`}>
          <SpecTree s={g.s} />
        </g>
      </svg>
      <span className="tr-tag be" style={{ left: be[0], top: be[1] }}>
        backend_specs/
      </span>
      <span className="tr-tag fe" style={{ left: fe[0], top: fe[1] }}>
        frontend_specs/ <em>← from the CONTRACT</em>
      </span>
      {READ_ORDER.map((k, i) => {
        const [x, y] = treeAt(o, BADGE_AT[k]);
        return (
          <span key={k} className="tr-badge" data-k={k} style={{ left: x, top: y }}>
            {i + 1}
          </span>
        );
      })}
      <Glass className="tr-handoff" tint="ember">
        <span className="tr-hl">Paste into your agent →</span>
        <code>Read SPEC.md, follow its read_order, then execute task 1.1</code>
      </Glass>
      <Glass className="tr-stamp" tint="mint">
        <b>slc doctor</b>
        <span className="pass">PASS ✓</span>
        <span className="sub">0 errors · exit 0</span>
      </Glass>
      <Glass className="tr-ci" tint="plain">
        <i /> spec-validate · CI · after every merge
      </Glass>
    </div>
  );
}

// ── 07 · Day two ─────────────────────────────────────────────────────────────
const TOOLS = [
  { cmd: 'slc feature "…"', desc: "Add one feature. A new phase; frozen files untouched.", tint: "ember" },
  { cmd: "slc audit", desc: "Security review of the specs. A report, never a silent fix.", tint: "clay" },
  { cmd: "slc estimate", desc: "Measured, derived, estimated — labelled. Never invented.", tint: "violet" },
  { cmd: "slc db", desc: "Your data model, read straight from ARCH. No LLM call.", tint: "blue" },
  { cmd: "slc doctor --fix", desc: "Validate the tree. Recompute stale counts. CI-ready.", tint: "mint" },
  { cmd: "slc bridge", desc: "AGENTS.md + CLAUDE.md — every agent starts from SPEC.md.", tint: "violet" },
  { cmd: "--emit · --consume", desc: "Headless. Your agent drives SLC — no terminal needed.", tint: "blue" },
  { cmd: "inspo/", desc: "Screenshots, logo, tokens — your brand, treated as law.", tint: "ember" },
] as const;
const CUBE: Record<string, [string, string, string]> = {
  ember: ["#FFC9A8", "#FF7C47", "#C94416"],
  clay: ["#FFD9C6", "#E58A6B", "#B25A3F"],
  violet: ["#E4DCFF", "#9D8CF5", "#5F4CC9"],
  blue: ["#D3E3FF", "#6E9BFF", "#3557C2"],
  mint: ["#D7FFF1", "#2BD99F", "#0F8F68"],
};
function MiniCube({ tint }: { tint: string }) {
  const [t, l, r] = CUBE[tint] ?? CUBE.ember;
  return (
    <svg className="tb-cube" viewBox="0 0 28 30" aria-hidden>
      <polygon points="14,1 27,8 14,15 1,8" fill={t} />
      <polygon points="1,8 14,15 14,29 1,22" fill={l} />
      <polygon points="27,8 14,15 14,29 27,22" fill={r} />
    </svg>
  );
}

const TB_INTRO: Choreo = (tl) => {
  tl.fromTo(".tb-card", { opacity: 0, y: 40, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: "back.out(1.7)", stagger: 0.07 }, 0.3);
  for (let i = 0; i < 8; i++) sfxAt(tl, "pop", 0.34 + i * 0.07);
};
const lightCards = (tl: gsap.core.Timeline, el: HTMLElement, idx: number[], gap = 0.55) =>
  idx.forEach((i, n) => {
    tl.call(() => el.querySelector(`.tb-card.c${i}`)?.classList.add("is-lit"), [], 0.2 + n * gap);
    sfxAt(tl, "tick", 0.2 + n * gap);
  });
const TB_BEATS: Array<Choreo | null> = [
  (tl, _o, el) => lightCards(tl, el, [0, 1, 3, 2]),
  (tl, _o, el) => lightCards(tl, el, [6, 5], 0.7),
];

export function SceneToolbelt({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, TB_INTRO, TB_BEATS);
  return (
    <div className="st-scene sc-tb" ref={root} data-o={o}>
      <div className="tb-head">
        <h2>
          <Liquid text="After day one." grad="aurora" delay={0.05} />
        </h2>
        <p>
          <Liquid text="Built project? These keep it honest." by="words" delay={0.4} />
        </p>
      </div>
      <div className="tb-grid">
        {TOOLS.map((t, i) => (
          <Glass key={t.cmd} className={cx("tb-card", `c${i}`)} tint={t.tint}>
            <MiniCube tint={t.tint} />
            <code className="tb-cmd">{t.cmd}</code>
            <p className="tb-desc">{t.desc}</p>
          </Glass>
        ))}
      </div>
    </div>
  );
}

// ── 08 · What it built ───────────────────────────────────────────────────────
const ISLES = {
  landscape: { s: 40, wm: [330, 530], wc: [800, 552], slc: [1270, 530] },
  portrait: { s: 34, wm: [250, 430], wc: [650, 750], slc: [250, 1065] },
} as const;
type IsleKey = "wm" | "wc" | "slc";
const PRODUCTS: Array<{ k: IsleKey; name: string; what: string; stats: Array<[number, string]>; note: string; stack: string; tint: "violet" | "blue" | "ember" }> = [
  {
    k: "wm",
    name: "Wise Manager",
    what: "AI project management for teams",
    stats: [
      [291, "tasks"],
      [46, "phases"],
      [358, "spec files"],
    ],
    note: "commit #1 — the spec",
    stack: "FastAPI · Next.js · an AI agent on the board",
    tint: "violet",
  },
  {
    k: "wc",
    name: "Wise Classrooms",
    what: "Friendly classroom portals — assignments, XP, badges",
    stats: [
      [116, "tasks, all done"],
      [213, "spec files"],
      [9, "weeks"],
    ],
    note: "spec-first, Jul → Sep 2026",
    stack: "Next.js · Supabase · row-level security",
    tint: "blue",
  },
  {
    k: "slc",
    name: "This website",
    what: "The SLC portal you're watching this on",
    stats: [
      [23, "tasks"],
      [45, "spec files"],
    ],
    note: "commit #1 — the spec",
    stack: "Next.js · FastAPI",
    tint: "ember",
  },
];
function focusIsle(el: HTMLElement, k: IsleKey | null) {
  el.querySelectorAll<HTMLElement>(".st-isle, .bu-card").forEach((n) => {
    const on = n.dataset.k === k;
    n.classList.toggle("is-focus", on);
    n.classList.toggle("is-dim", !!k && !on);
  });
}
const BU_INTRO: Choreo = (tl) => {
  (["wm", "wc", "slc"] as const).forEach((k, i) => {
    tl.fromTo(`.st-isle[data-k="${k}"]`, { opacity: 0, y: 180 }, { opacity: 1, y: 0, duration: 1.2, ease: "expo.out" }, 0.1 + i * 0.3);
    sfxAt(tl, "rise", 0.1 + i * 0.3);
  });
};
const countCard = (tl: gsap.core.Timeline, el: HTMLElement, k: IsleKey, at: number) => {
  el.querySelectorAll<HTMLElement>(`.bu-card[data-k="${k}"] .bu-n`).forEach((n, i) => {
    countUp(tl, n, Number(n.dataset.to), at + i * 0.12, 1.2, i === 0 ? 9 : 0);
  });
};
const BU_BEATS: Array<Choreo | null> = [
  (tl) => {
    tl.fromTo(".bu-card", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out", stagger: 0.12 }, 0.1);
    for (let i = 0; i < 3; i++) sfxAt(tl, "pop", 0.12 + i * 0.12);
  },
  (tl, _o, el) => {
    tl.call(() => focusIsle(el, "wm"), [], 0.1);
    countCard(tl, el, "wm", 0.2);
    sfxAt(tl, "chime", 1.3);
  },
  (tl, _o, el) => {
    tl.call(() => focusIsle(el, "wc"), [], 0.1);
    countCard(tl, el, "wc", 0.2);
    sfxAt(tl, "chime", 1.3);
  },
  (tl, _o, el) => {
    tl.call(() => focusIsle(el, "slc"), [], 0.1);
    countCard(tl, el, "slc", 0.2);
    sfxAt(tl, "sparkle", 1.2);
  },
];

export function SceneBuilt({ beat, o }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, BU_INTRO, BU_BEATS);
  const g = ISLES[o];
  const L = o === "landscape" ? { w: 1600, h: 900 } : { w: 900, h: 1600 };
  return (
    <div className="st-scene sc-bu" ref={root} data-o={o}>
      <svg className="bu-art" viewBox={`0 0 ${L.w} ${L.h}`} width={L.w} height={L.h} aria-hidden>
        <IsoDefs />
        {(["wm", "wc", "slc"] as const).map((k) => (
          <g key={k} transform={`translate(${g[k][0]},${g[k][1]})`}>
            <g className="st-isle" data-k={k}>
              <Island kind={k} s={g.s} />
            </g>
          </g>
        ))}
      </svg>
      {PRODUCTS.map((p) => (
        <div key={p.k} className={cx("bu-card", `k-${p.k}`)} data-k={p.k}>
          <Glass tint={p.tint} className="bu-in">
            <span className="bu-name">{p.name}</span>
            <span className="bu-what">{p.what}</span>
            <span className="bu-stats">
              {p.stats.map(([n, label]) => (
                <span key={label} className="bu-stat">
                  <b className="bu-n" data-to={n}>
                    0
                  </b>
                  <em>{label}</em>
                </span>
              ))}
            </span>
            <span className="bu-note">{p.note}</span>
            <span className="bu-stack">{p.stack}</span>
          </Glass>
        </div>
      ))}
    </div>
  );
}

// ── 09 · The maker ───────────────────────────────────────────────────────────
const STATS: Array<[string, number]> = [
  ["SPECS", 10],
  ["SHIPPING", 9],
  ["SLEEP", 2],
];
const MK_BEATS: Array<Choreo | null> = [
  (tl) => emote(tl, "claude", "?", 0.25, 2.4),
  (tl) => {
    tl.fromTo(".mk-card", { opacity: 0, x: 70, scale: 0.97 }, { opacity: 1, x: 0, scale: 1, duration: 0.75, ease: "expo.out" }, 0.05);
    sfxAt(tl, "whoosh", 0.05);
    tl.fromTo(".mk-por", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.55, ease: "back.out(2)" }, 0.3);
    sfxAt(tl, "sparkle", 0.45);
    tl.fromTo(".mk-row", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.14 }, 0.8);
    tl.fromTo(".mk-links a, .mk-stats", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.1 }, 1.35);
    emote(tl, "claude", "!", 0.5, 1.8);
  },
  (tl, _o, el) => {
    STATS.forEach(([, n], s) => {
      const segs = el.querySelectorAll<HTMLElement>(`.mk-stat.s${s} b`);
      segs.forEach((seg, i) => {
        if (i >= n) return;
        const at = 0.1 + s * 0.32 + i * 0.045;
        tl.call(() => seg.classList.add("on"), [], at);
        if (i % 2 === 0) sfxAt(tl, "count", at);
      });
    });
    tl.call(() => el.querySelector(".mk-stat.s2")?.classList.add("is-low"), [], 1.3);
    emote(tl, "claude", "♥", 1.5, 2.2);
  },
];

export function SceneMaker({ beat, o, speaker, lineKey }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, null, MK_BEATS);
  return (
    <div className="st-scene sc-mk" ref={root} data-o={o}>
      <Duo o={o} variant="left" speaker={speaker} lineKey={lineKey} />
      <Glass className="mk-card" tint="clay">
        <div className="mk-por">
          <Sprite def={DEV_FACE} px={o === "landscape" ? 10 : 9} label="Shahabuddin, pixel portrait">
            <Pixels rows={DEV_FACE_BLINK.rows} pal={DEV_FACE_BLINK.pal} className="st-lid" />
          </Sprite>
          <span className="mk-p1">PLAYER 1</span>
        </div>
        <div className="mk-info">
          <p className="mk-eyebrow">the maker</p>
          <h2 className="mk-name">{beat >= 1 ? <Liquid text="Shahabuddin" grad="ember" delay={0.45} /> : null}</h2>
          <p className="mk-row mk-role">Full-stack AI engineer · Karachi, Pakistan</p>
          <dl className="mk-dl">
            <div className="mk-row">
              <dt>Built</dt>
              <dd>SLC — the language and its CLI · Wise Manager · Wise Classrooms · Nodis · Coloriqo</dd>
            </div>
            <div className="mk-row">
              <dt>Leads</dt>
              <dd>The team at WeWise Labs · software at 24/7 Logistics</dd>
            </div>
            <div className="mk-row">
              <dt>Also</dt>
              <dd>Hackathon team lead · mentors students in practical engineering</dd>
            </div>
          </dl>
          <div className="mk-stats">
            {STATS.map(([label], s) => (
              <div key={label} className={cx("mk-stat", `s${s}`)}>
                <span>{label}</span>
                <span className="mk-bar">
                  {Array.from({ length: 10 }, (_, i) => (
                    <b key={i} />
                  ))}
                </span>
              </div>
            ))}
          </div>
          <div className="mk-links">
            <a href="https://github.com/shahabuddin135" target="_blank" rel="noopener noreferrer">
              github.com/shahabuddin135 ↗
            </a>
            <a href="https://wewiselabs.com" target="_blank" rel="noopener noreferrer">
              wewiselabs.com ↗
            </a>
          </div>
        </div>
      </Glass>
    </div>
  );
}

// ── 10 · Your turn ───────────────────────────────────────────────────────────
function CopyPill({ video }: { video?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText("npx @wewiselabs/slc");
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the command is visible anyway */
    }
  };
  return (
    <button type="button" className="ct-pill st-glass tint-ember" onClick={copy} aria-label="Copy npx @wewiselabs/slc">
      <span className="ps">$</span>
      <span className="cmd">npx @wewiselabs/slc</span>
      {!video && <span className="cp">{copied ? "copied ✓" : "copy"}</span>}
    </button>
  );
}

const CT_BEATS: Array<Choreo | null> = [
  (tl) => {
    sfxAt(tl, "sparkle", 0.1);
    sfxAt(tl, "riser", 1.0);
  },
  (tl) => {
    tl.to(".ct-l1, .ct-l2", { opacity: 0, y: -30, filter: "blur(10px)", duration: 0.4, ease: "power2.in" }, 0);
    sfxAt(tl, "impact", 0.4);
    tl.fromTo(".ct-row", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, ease: "expo.out" }, 0.95);
    sfxAt(tl, "chime", 0.95);
  },
];

export function SceneCta({ beat, o, speaker, lineKey, ended, video, onReplay }: SceneProps) {
  const root = useRef<HTMLDivElement>(null);
  useChoreo(root, beat, o, null, CT_BEATS);
  return (
    <div className={cx("st-scene sc-ct", ended && "is-ended", video && "is-video")} ref={root} data-o={o}>
      <div className="ct-head">
        {beat >= 0 && (
          <>
            <p className="ct-l1">
              <Liquid text="Your idea. Your AI." grad="moon" stagger={0.02} />
            </p>
            <p className="ct-l2">
              <Liquid text="Write it down once." by="words" delay={0.55} />
            </p>
          </>
        )}
        {beat >= 1 && (
          <h2 className="ct-big">
            <Liquid text="Specs, not vibes." grad="ember" delay={0.35} stagger={0.02} />
          </h2>
        )}
      </div>
      <div className="ct-row">
        <CopyPill video={video} />
        {video ? (
          <span className="ct-url">
            <span>try it free</span> <b>slc.wewiselabs.com</b>
          </span>
        ) : (
          <span className="ct-btns">
            <Link href="/docs" className="ct-btn primary">
              Read the docs →
            </Link>
            <button type="button" className="ct-btn" onClick={onReplay}>
              Watch again ↺
            </button>
            <Link href="/" className="ct-btn ghost">
              Back to the site
            </Link>
          </span>
        )}
      </div>
      <Duo o={o} speaker={speaker} lineKey={lineKey} />
      <div className="ct-credits">
        <p>
          A WeWise Labs production · story, specs &amp; code by <b>Shahabuddin</b>
        </p>
        <p className="fine">
          Claude Code is a product of Anthropic. SLC is an independent project by WeWise Labs and is not affiliated with
          or endorsed by Anthropic.
        </p>
      </div>
    </div>
  );
}

export const SCENE_VIEWS: Record<string, (p: SceneProps) => React.ReactElement> = {
  open: SceneOpen,
  drift: SceneDrift,
  command: SceneCommand,
  scrutiny: SceneScrutiny,
  mission: SceneMission,
  tree: SceneTree,
  toolbelt: SceneToolbelt,
  built: SceneBuilt,
  maker: SceneMaker,
  cta: SceneCta,
};
