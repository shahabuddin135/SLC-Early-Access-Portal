"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { buildPlan, captionEnd, clamp, EASE, hash, wordAt, type PlanLine } from "./film";
import { SHOTS } from "./shots";
import { renderShortAudio, renderShortWav } from "./sound";

// The player. One plan, three ways to watch it:
//   /story/short            the website: poster → play, sound rendered in the browser
//   /story/short?render=1   the video renderer steps it frame by frame (video/render.mjs --film short)
//   /story/short?t=12.5     a single still at any time, for checking a frame

const plan = buildPlan();

/** What video/render.mjs and the still-frame checker talk to. */
const hooks = () =>
  window as unknown as {
    __story?: { plan: { total: number; cover: number; captions: typeof plan.captions; scenes: [] }; start: () => void; soundtrack: () => Promise<string> };
    __seek?: (t: number) => void;
    __plan?: typeof plan;
  };

function shotAt(T: number) {
  for (const s of plan.shots) if (T < s.end) return s;
  return plan.shots[plan.shots.length - 1];
}

/** Caption chunks: a few words at a time, broken at sentence ends, like Reels captions. */
function chunk(text: string): number[][] {
  const words = text.split(/\s+/);
  const out: number[][] = [];
  let cur: number[] = [];
  let len = 0;
  words.forEach((w, i) => {
    if (cur.length && len + w.length + 1 > 22) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(i);
    len += w.length + 1;
    if (/[.!?…]$/.test(w) && len > 9) {
      out.push(cur);
      cur = [];
      len = 0;
    }
  });
  if (cur.length) out.push(cur);
  return out;
}

function Captions({ T }: { T: number }) {
  let line: PlanLine | null = null;
  plan.lines.forEach((l, i) => {
    if (T >= l.start && T < captionEnd(plan.lines, plan.shots, i, plan.total)) line = l;
  });
  if (!line) return null;
  const l: PlanLine = line;
  const words = l.text.split(/\s+/);
  const wi = Math.max(0, wordAt(l, T));
  const group = chunk(l.text).find((g) => g.includes(wi)) ?? [];
  const since = T - (l.words[wi]?.[0] ?? l.start);
  return (
    <div className={`sh-cap ${l.who}`} key={`${l.id}-${group[0]}`}>
      <span className="who">{l.who === "claude" ? "CLAUDE" : "YOU"}</span>
      <p>
        {group.map((i) => (
          <span
            key={i}
            className={i < wi ? "said" : i === wi ? "now" : "next"}
            style={i === wi ? { transform: `scale(${(1 + (1 - EASE.out(clamp(since / 0.14))) * 0.16).toFixed(3)})` } : undefined}
          >
            {words[i]}
          </span>
        ))}
      </p>
    </div>
  );
}

function Hook({ T }: { T: number }) {
  // on screen from the very first frame: it is what stops the scroll
  const s = plan.shots[0];
  if (T > s.end) return null;
  return (
    <div className="sh-hook" style={{ opacity: clamp((s.end - T) / 0.2), transform: "translateX(-50%)" }}>
      <b>POV:</b> your AI has amnesia
    </div>
  );
}

function Frame({ T }: { T: number }) {
  const shot = shotAt(T);
  const View = SHOTS[shot.kind];
  const local = T - shot.start;
  const whip = shot.tr === "whip" && local < 0.18 ? 1 - EASE.out(local / 0.18) : 0;
  const f = Math.floor(T * 24);
  return (
    <>
      <div className="sh-frame" style={whip ? { transform: `translateX(${(whip * 240).toFixed(1)}px)`, filter: `blur(${(whip * 12).toFixed(1)}px)` } : undefined}>
        <View plan={plan} shot={shot} T={T} />
      </div>
      {shot.tr === "smash" && local < 0.08 && <i className="sh-flash" style={{ opacity: 1 - local / 0.08 }} />}
      {whip > 0 && <i className="sh-whip" style={{ opacity: whip }} />}
      <Hook T={T} />
      <Captions T={T} />
      <i className="sh-vignette" />
      <i className="sh-grain" style={{ backgroundPosition: `${Math.round(hash(f, 1) * 160)}px ${Math.round(hash(f, 2) * 160)}px` }} />
    </>
  );
}

type Phase = "poster" | "loading" | "playing" | "paused" | "ended";

type Mode = "web" | "render" | "still";
const noSubscribe = () => () => {};
const modeFromUrl = (): Mode => {
  const q = new URLSearchParams(window.location.search);
  return q.get("render") === "1" ? "render" : q.get("t") != null ? "still" : "web";
};

export default function ShortFilm() {
  const mode = useSyncExternalStore(noSubscribe, modeFromUrl, (): Mode => "web");
  const [T, setT] = useState(plan.cover);
  const [phase, setPhase] = useState<Phase>("poster");
  const [scale, setScale] = useState(0);
  const ctxRef = useRef<AudioContext | null>(null);
  const bufRef = useRef<AudioBuffer | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const t0Ref = useRef(0);

  // fit the 1080×1920 stage to the window
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1080, window.innerHeight / 1920));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    if (mode === "render") {
      let t0 = -1;
      let raf = 0;
      hooks().__story = {
        plan: { total: plan.total, cover: plan.cover, captions: plan.captions, scenes: [] },
        start: () => {
          t0 = performance.now();
        },
        soundtrack: () => renderShortWav(plan),
      };
      const loop = () => {
        setT(t0 >= 0 ? (performance.now() - t0) / 1000 : 0);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(raf);
    }
    if (mode === "still") {
      hooks().__seek = (t: number) => setT(t);
      hooks().__plan = plan;
      const raf = requestAnimationFrame(() => setT(Number(new URLSearchParams(window.location.search).get("t")) || 0));
      return () => cancelAnimationFrame(raf);
    }
  }, [mode]);

  // the website clock is the audio clock, so picture and sound can't drift
  useEffect(() => {
    if (mode !== "web" || phase !== "playing") return;
    let raf = 0;
    const loop = () => {
      const ctx = ctxRef.current;
      if (ctx) {
        const t = ctx.currentTime - t0Ref.current;
        if (t >= plan.total) {
          setT(plan.total - 0.001);
          setPhase("ended");
          return;
        }
        setT(Math.max(0, t));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, phase]);

  const play = useCallback(async () => {
    if (!ctxRef.current) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AC();
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") await ctx.resume();
    if (!bufRef.current) {
      setPhase("loading");
      bufRef.current = await renderShortAudio(plan);
    }
    try {
      srcRef.current?.stop();
    } catch {
      /* already stopped */
    }
    const src = ctx.createBufferSource();
    src.buffer = bufRef.current;
    src.connect(ctx.destination);
    t0Ref.current = ctx.currentTime + 0.08;
    src.start(t0Ref.current);
    srcRef.current = src;
    setT(0);
    setPhase("playing");
  }, []);

  const toggle = useCallback(() => {
    const ctx = ctxRef.current;
    if (phase === "playing" && ctx) {
      void ctx.suspend();
      setPhase("paused");
    } else if (phase === "paused" && ctx) {
      void ctx.resume();
      setPhase("playing");
    } else if (phase === "poster" || phase === "ended") void play();
  }, [phase, play]);

  useEffect(() => {
    if (mode !== "web") return;
    const key = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [mode, toggle]);

  useEffect(
    () => () => {
      void ctxRef.current?.close();
    },
    [],
  );

  const web = mode === "web";
  return (
    <div className={`sh-root${web ? "" : " is-video"}`} onClick={web && phase !== "loading" ? toggle : undefined}>
      <div className="sh-stage" style={{ ["--s" as string]: scale || undefined }}>
        <Frame T={T} />
        {web && phase !== "playing" && (
          <div className={`sh-ui ${phase}`}>
            {phase === "poster" || phase === "loading" ? (
              <>
                <p className="eyebrow">WeWise Labs · a {Math.round(plan.total)}-second short</p>
                <h1>Have we met?</h1>
                <button type="button" className="play" aria-label="Play the film" disabled={phase === "loading"}>
                  {phase === "loading" ? <span className="spin" /> : <svg width="34" height="38" viewBox="0 0 14 16" fill="currentColor"><path d="M0 0l14 8-14 8z" /></svg>}
                </button>
                <p className="hint">Sound on</p>
              </>
            ) : phase === "paused" ? (
              <button type="button" className="play" aria-label="Resume">
                <svg width="34" height="38" viewBox="0 0 14 16" fill="currentColor"><path d="M0 0l14 8-14 8z" /></svg>
              </button>
            ) : (
              <div className="again">
                <button type="button" className="play" aria-label="Watch again">
                  ↺
                </button>
                <Link href="/docs" onClick={(e) => e.stopPropagation()}>
                  Read the docs →
                </Link>
              </div>
            )}
          </div>
        )}
        {web && phase !== "poster" && <i className="sh-progress" style={{ transform: `scaleX(${(T / plan.total).toFixed(4)})` }} />}
      </div>
    </div>
  );
}
