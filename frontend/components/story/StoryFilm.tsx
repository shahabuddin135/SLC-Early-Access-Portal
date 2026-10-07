"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Maximize, Mic, MicOff, Minimize, Music, Pause, Play, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { SCENES, SPEAKERS, WIPE_SECONDS, filmPlan, filmSeconds, lineId, lineSeconds, type Line, type Orient } from "./script";
import { World, LAYOUT, worldExtent } from "./World";
import { Duo, SCENE_VIEWS } from "./scenes";
import { Liquid, cx, prefersReduced, useSearch, useViewport } from "./ui";
import { CLAWD, CLAWD_BLINK, DEV_FACE, DEV_FACE_BLINK, Pixels, Sprite } from "./pixel";
import { renderSoundtrack, sound, type Cue } from "./audio";

type Phase = "poster" | "playing" | "paused" | "ended";

const ALL_LINES = SCENES.flatMap((s) => s.lines.map((_, i) => lineId(s.id, i)));

// ── preferences (localStorage, read through a tiny store so SSR stays clean) ──
const prefListeners = new Set<() => void>();
const prefs = {
  subscribe(cb: () => void) {
    prefListeners.add(cb);
    window.addEventListener("storage", cb);
    return () => {
      prefListeners.delete(cb);
      window.removeEventListener("storage", cb);
    };
  },
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, v: string) {
    try {
      window.localStorage.setItem(key, v);
    } catch {
      /* private mode — keep the in-memory choice */
    }
    prefListeners.forEach((l) => l());
  },
};
function usePref(key: string): string | null {
  return useSyncExternalStore(prefs.subscribe, () => prefs.get(key), () => null);
}

const noopSub = () => () => {};
function subFullscreen(cb: () => void) {
  document.addEventListener("fullscreenchange", cb);
  return () => document.removeEventListener("fullscreenchange", cb);
}

// ── the director ─────────────────────────────────────────────────────────────
// Owns the film's clock. Every wait is a GSAP delayedCall, so pausing the
// global timeline freezes the picture, the cues and the script together, and
// the video renderer can step it frame by frame. Each line lasts exactly as
// long as its narration clip (plus a breath), so voices and picture stay locked.
interface DirectorUI {
  setScene: (i: number) => void;
  setBeat: (b: number) => void;
  bumpRun: () => void;
  setPhase: (p: Phase) => void;
  setTalking: (t: boolean) => void;
  wipe: (mid: () => void) => gsap.core.Timeline | null;
  resetWipe: () => void;
}

class Director {
  private gen = 0;
  private calls: gsap.core.Tween[] = [];
  private wipeTl: gsap.core.Timeline | null = null;
  voices = true;

  constructor(private ui: DirectorUI) {}

  private later(sec: number, fn: () => void) {
    this.calls.push(gsap.delayedCall(Math.max(0, sec), fn));
  }

  private clear() {
    this.gen++;
    this.calls.forEach((c) => c.kill());
    this.calls = [];
    if (this.wipeTl) {
      this.wipeTl.kill();
      this.wipeTl = null;
      this.ui.resetWipe();
    }
    sound.stopVoice();
    this.ui.setTalking(false);
  }

  start(i: number) {
    this.clear();
    this.ui.setPhase("playing");
    this.scene(i);
  }

  jump(i: number) {
    this.clear();
    gsap.globalTimeline.resume();
    sound.resume();
    this.ui.setPhase("playing");
    const g = this.gen;
    this.wipeTl = this.ui.wipe(() => g === this.gen && this.scene(i));
    if (!this.wipeTl) this.scene(i);
  }

  private scene(i: number) {
    const g = ++this.gen;
    this.ui.setScene(i);
    this.ui.setBeat(-1);
    this.ui.bumpRun();
    sound.setEnergy(SCENES[i].energy);
    this.later(SCENES[i].lead, () => g === this.gen && this.line(i, 0, g));
  }

  private line(i: number, b: number, g: number) {
    const sc = SCENES[i];
    const ln: Line = sc.lines[b];
    const dur = lineSeconds(i, b);
    this.ui.setBeat(b);
    this.ui.setTalking(true);
    if (this.voices) sound.voice(lineId(sc.id, b));
    else sound.sfx(ln.who === "dev" ? "blipDev" : "blipClaude");
    this.later(Math.max(0.6, dur - 0.35), () => g === this.gen && this.ui.setTalking(false));
    this.later(dur, () => {
      if (g !== this.gen) return;
      if (b + 1 < sc.lines.length) this.line(i, b + 1, g);
      else this.later(sc.tail, () => g === this.gen && this.advance(i + 1, g));
    });
  }

  private advance(i: number, g: number) {
    if (i >= SCENES.length) {
      this.ui.setPhase("ended");
      return;
    }
    this.wipeTl = this.ui.wipe(() => g === this.gen && this.scene(i));
    if (!this.wipeTl) this.scene(i);
  }

  pause() {
    gsap.globalTimeline.pause();
    sound.pause();
    this.ui.setPhase("paused");
  }

  resume() {
    gsap.globalTimeline.resume();
    sound.resume();
    this.ui.setPhase("playing");
  }

  setVoices(on: boolean) {
    this.voices = on;
    if (!on) sound.stopVoice();
  }

  dispose() {
    this.clear();
    gsap.globalTimeline.resume();
    sound.stopAll();
  }
}

// ── the wipe: a pixel-block cut between chapters ─────────────────────────────
const WIPE_COLS = 16;
const STOPS: Array<[number, number, number]> = [
  [43, 28, 92],
  [124, 58, 237],
  [255, 61, 139],
  [255, 107, 51],
];
function cellColor(c: number, r: number, rows: number) {
  const t = (c / (WIPE_COLS - 1) + r / Math.max(1, rows - 1)) / 2;
  const seg = Math.min(STOPS.length - 2, Math.floor(t * (STOPS.length - 1)));
  const f = t * (STOPS.length - 1) - seg;
  const [a, b] = [STOPS[seg], STOPS[seg + 1]];
  const mix = (i: number) => Math.round(a[i] + (b[i] - a[i]) * f);
  return `rgb(${mix(0)},${mix(1)},${mix(2)})`;
}
// the cut's first half (cells cover the frame) must last WIPE_SECONDS: duration + stagger
const WIPE_IN = 0.22;
const WIPE_STAGGER = WIPE_SECONDS - WIPE_IN;

// ── dialogue: both speakers always on stage, the active one lit ──────────────
function Dialogue({ line, lineKey, talking, o, on }: { line: Line | null; lineKey: string; talking: boolean; o: Orient; on: boolean }) {
  const who = line?.who ?? "dev";
  return (
    <div className={cx("st-dlg", on && line && "is-on", `who-${who}`, talking && "is-talking")} aria-live="polite">
      <div className="dlg-por p-dev">
        <Sprite def={DEV_FACE} px={o === "landscape" ? 4.6 : 4.2}>
          <Pixels rows={DEV_FACE_BLINK.rows} pal={DEV_FACE_BLINK.pal} className="st-lid" />
        </Sprite>
      </div>
      <div className="dlg-mid">
        <div className="dlg-name">
          <span className="nm nm-dev">{SPEAKERS.dev.name}</span>
          <span className="nm nm-claude">✻ {SPEAKERS.claude.name}</span>
          <span className="dlg-wave" aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
        <p className="dlg-text" key={lineKey}>
          {line ? <Liquid text={line.text} by="words" blur={8} rise={46} dur={0.7} stagger={0.03} /> : null}
        </p>
      </div>
      <div className="dlg-por p-claude">
        <Sprite def={CLAWD} px={o === "landscape" ? 2.6 : 2.35}>
          <Pixels rows={CLAWD_BLINK.rows} pal={CLAWD_BLINK.pal} className="st-lid lid-b" />
        </Sprite>
      </div>
    </div>
  );
}

function resolveScene(v: string | null): number {
  if (!v) return 0;
  const n = Number(v);
  if (Number.isInteger(n) && n >= 1 && n <= SCENES.length) return n - 1;
  const i = SCENES.findIndex((s) => s.id === v);
  return i < 0 ? 0 : i;
}

/** "t,r,b,l" in CSS px — the video keeps the story inside a platform's safe zone. */
function parseInsets(v: string | null): [number, number, number, number] {
  const n = (v ?? "").split(",").map(Number);
  return n.length === 4 && n.every((x) => Number.isFinite(x) && x >= 0) ? (n as [number, number, number, number]) : [0, 0, 0, 0];
}

declare global {
  interface Window {
    __story?: {
      plan: ReturnType<typeof filmPlan>;
      start: () => void;
      cues: () => Cue[];
      soundtrack: () => Promise<string>;
    };
  }
}

export default function StoryFilm() {
  const vp = useViewport();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const render = params.get("render") === "1";
  const clean = render || params.get("clean") === "1";
  const autoplay = params.get("autoplay") === "1";
  const startAt = resolveScene(params.get("scene"));
  const [it, ir, ib, il] = parseInsets(params.get("safe"));

  const orient: Orient = vp.h > vp.w * 1.05 ? "portrait" : "landscape";
  const D = LAYOUT[orient];
  const boxW = vp.w - il - ir;
  const boxH = vp.h - it - ib;
  const scale = Math.min(boxW / D.w, boxH / D.h);
  const cxp = il + boxW / 2;
  const cyp = it + boxH / 2;
  const extent = useMemo(
    () => worldExtent(orient, { left: cxp / scale - D.w / 2, right: (vp.w - cxp) / scale - D.w / 2, top: cyp / scale - D.h / 2, bottom: (vp.h - cyp) / scale - D.h / 2 }),
    [orient, cxp, cyp, scale, vp.w, vp.h, D.w, D.h],
  );
  const wipeRows = Math.max(9, Math.ceil((WIPE_COLS * vp.h) / vp.w));

  const [phase, setPhase] = useState<Phase>("poster");
  const [sceneIdx, setSceneIdx] = useState(0);
  const [beat, setBeat] = useState(-1);
  const [run, setRun] = useState(0);
  const [talking, setTalking] = useState(false);
  const [hud, setHud] = useState(true);

  const voicePref = usePref("slc-story-voices");
  const musicPref = usePref("slc-story-music");
  const voicesOn = voicePref !== "0";
  const musicOn = musicPref !== "0";

  const isFs = useSyncExternalStore(subFullscreen, () => !!document.fullscreenElement, () => false);
  const fsOk = useSyncExternalStore(noopSub, () => !!document.fullscreenEnabled, () => false);

  const rootRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const dirRef = useRef<Director | null>(null);
  const hudTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const director = () => {
    if (!dirRef.current) {
      dirRef.current = new Director({
        setScene: setSceneIdx,
        setBeat,
        bumpRun: () => setRun((r) => r + 1),
        setPhase,
        setTalking,
        wipe: (mid) => {
          const el = wipeRef.current;
          if (!el) return null;
          const cells = el.querySelectorAll("i");
          const rows = Number(el.dataset.rows) || 9;
          sound.sfx("whoosh");
          const tl = gsap.timeline();
          tl.set(el, { visibility: "visible" });
          if (prefersReduced()) {
            tl.set(cells, { scale: 1.04 });
            tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: WIPE_SECONDS });
            tl.call(mid);
            tl.to(el, { opacity: 0, duration: 0.35 }, "+=0.05");
          } else {
            tl.set(el, { opacity: 1 });
            tl.fromTo(
              cells,
              { scale: 0 },
              { scale: 1.04, duration: WIPE_IN, ease: "power2.in", stagger: { grid: [rows, WIPE_COLS], from: "start", amount: WIPE_STAGGER } },
            );
            tl.call(mid);
            tl.to(
              cells,
              { scale: 0, duration: 0.26, ease: "power2.out", stagger: { grid: [rows, WIPE_COLS], from: "end", amount: 0.26 } },
              "+=0.05",
            );
          }
          tl.set(el, { visibility: "hidden" });
          return tl;
        },
        resetWipe: () => {
          const el = wipeRef.current;
          if (!el) return;
          gsap.set(el.querySelectorAll("i"), { scale: 0 });
          gsap.set(el, { visibility: "hidden", opacity: 1 });
        },
      });
    }
    const d = dirRef.current;
    d.voices = render || voicesOn;
    return d;
  };

  const begin = (i = startAt) => {
    if (sound.ensure()) {
      sound.preload(ALL_LINES);
      sound.setMusic(musicOn);
    }
    director().start(i);
    pokeHud();
  };
  const toggle = () => {
    if (phase === "poster") return begin();
    if (phase === "ended") return director().jump(0);
    if (phase === "playing") director().pause();
    else director().resume();
  };
  const jumpTo = (i: number) => {
    if (phase === "poster") return begin(i);
    sound.ensure();
    director().jump(Math.max(0, Math.min(SCENES.length - 1, i)));
  };
  const toggleVoices = () => {
    const on = !voicesOn;
    prefs.set("slc-story-voices", on ? "1" : "0");
    director().setVoices(on);
  };
  const toggleMusic = () => {
    const on = !musicOn;
    prefs.set("slc-story-music", on ? "1" : "0");
    if (sound.ensure()) sound.setMusic(on);
  };
  const toggleFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void rootRef.current?.requestFullscreen?.();
  };
  function pokeHud() {
    setHud(true);
    if (hudTimer.current) clearTimeout(hudTimer.current);
    hudTimer.current = setTimeout(() => setHud(false), 2600);
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (render || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") {
      if (t?.tagName === "BUTTON" || t?.tagName === "A") return;
      e.preventDefault();
      toggle();
    } else if (k === "arrowright" || k === "l") jumpTo(sceneIdx + 1);
    else if (k === "arrowleft" || k === "j") jumpTo(beat > 0 || phase === "ended" ? sceneIdx : sceneIdx - 1);
    else if (k === "m") toggleMusic();
    else if (k === "v") toggleVoices();
    else if (k === "f") toggleFs();
    else if (k === "r") jumpTo(0);
    else return;
    pokeHud();
  });
  const onHidden = useEffectEvent(() => {
    if (!render && document.hidden && phase === "playing") director().pause();
  });
  const onAutoplay = useEffectEvent(() => begin());
  // The video renderer drives the film from outside: it starts it, steps the
  // page clock frame by frame, then asks for the cues and the soundtrack.
  const exposeRender = useEffectEvent(() => {
    let cues: Cue[] = [];
    const plan = filmPlan();
    window.__story = {
      plan,
      start: () => {
        cues = sound.record();
        director().start(0);
      },
      cues: () => cues,
      soundtrack: () => {
        // the score resolves as the last line starts, then rings through the end card
        const last = plan.scenes[plan.scenes.length - 1].lines;
        return renderSoundtrack({ duration: plan.total, cues, end: last[last.length - 1] ?? plan.end });
      },
    };
  });

  useEffect(() => {
    const kd = (e: KeyboardEvent) => onKey(e);
    const vis = () => onHidden();
    window.addEventListener("keydown", kd);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", kd);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  useEffect(() => {
    if (render) {
      exposeRender();
      return;
    }
    if (!autoplay) return;
    const t = setTimeout(() => onAutoplay(), 450);
    return () => clearTimeout(t);
  }, [autoplay, render]);

  useEffect(
    () => () => {
      dirRef.current?.dispose();
      if (hudTimer.current) clearTimeout(hudTimer.current);
    },
    [],
  );

  const scene = SCENES[sceneIdx];
  const line = phase !== "poster" && beat >= 0 ? scene.lines[beat] : null;
  const View = SCENE_VIEWS[scene.id];
  const ended = phase === "ended";
  const fill = (i: number) => (i < sceneIdx ? 1 : i > sceneIdx ? 0 : ended ? 1 : (beat + 1) / scene.lines.length);
  const runtime = Math.round(filmSeconds() / 30) / 2;

  return (
    <div
      ref={rootRef}
      className={cx(
        "st-root",
        `o-${orient}`,
        `ph-${phase}`,
        phase === "paused" && "is-paused",
        clean && "is-clean",
        render && "is-render",
        (hud || phase !== "playing") && "hud-on",
      )}
      onPointerMove={pokeHud}
      onPointerDown={pokeHud}
    >
      <div className="st-stage" style={{ width: D.w, height: D.h, left: cxp, top: cyp, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <World orient={orient} extent={extent} roof={phase === "poster" || scene.roof} mood={phase === "poster" ? "calm" : scene.mood} />

        {phase === "poster" ? (
          render ? null : (
            <>
              <Duo o={orient} speaker={null} lineKey="poster" />
              <div className="st-poster">
                <p className="pst-eye">WeWise Labs · a short film · about {runtime} min</p>
                <h1 className="pst-title">
                  <Liquid text="Specs, not vibes." grad="moon" delay={0.2} />
                </h1>
                <p className="pst-sub">
                  A builder and Claude Code, one long night under the moon — and everything SLC built after it.
                </p>
                <div className="pst-row">
                  <button type="button" className="pst-play" onClick={() => begin()}>
                    <Play aria-hidden /> Play the story
                  </button>
                  <button type="button" className={cx("pst-opt", voicesOn && "on")} onClick={toggleVoices} aria-pressed={voicesOn}>
                    {voicesOn ? <Mic aria-hidden /> : <MicOff aria-hidden />} Voices {voicesOn ? "on" : "off"}
                  </button>
                  <button type="button" className={cx("pst-opt", musicOn && "on")} onClick={toggleMusic} aria-pressed={musicOn}>
                    <Music aria-hidden /> Music {musicOn ? "on" : "off"}
                  </button>
                </div>
                <p className="pst-hint">Best with sound · Space pause · ← → chapters · F fullscreen</p>
              </div>
            </>
          )
        ) : (
          <>
            <View
              key={`${run}-${orient}`}
              beat={beat}
              o={orient}
              speaker={line?.who ?? null}
              lineKey={`${sceneIdx}.${beat}`}
              ended={ended}
              video={render}
              onReplay={() => jumpTo(0)}
            />
            <div className="st-chap" key={`chap-${run}`}>
              <span className="chap-n">{scene.num}</span>
              <span className="chap-t">
                <Liquid text={scene.title} grad="ice" delay={0.15} stagger={0.025} />
              </span>
            </div>
          </>
        )}

        <Dialogue line={line} lineKey={`${run}.${beat}`} talking={talking} o={orient} on={!ended} />
      </div>

      {!render && <div className="st-grain" aria-hidden />}
      <div className="st-vignette" aria-hidden />

      <div
        className="st-wipe"
        ref={wipeRef}
        data-rows={wipeRows}
        style={{ gridTemplateColumns: `repeat(${WIPE_COLS}, 1fr)`, gridTemplateRows: `repeat(${wipeRows}, 1fr)` }}
        aria-hidden
      >
        {Array.from({ length: wipeRows * WIPE_COLS }, (_, i) => (
          <i key={i} style={{ background: cellColor(i % WIPE_COLS, Math.floor(i / WIPE_COLS), wipeRows) }} />
        ))}
      </div>

      <div className="st-top">
        <Link href="/" className="st-back">
          <span aria-hidden>←</span> <b>[SLC]</b> <span className="st-back-t">back to the site</span>
        </Link>
        {phase !== "poster" && (
          <span className="st-count">
            {scene.num} / {String(SCENES.length).padStart(2, "0")} · {scene.title}
          </span>
        )}
      </div>

      {phase !== "poster" && (
        <div className="st-hud" role="toolbar" aria-label="Story controls">
          <button type="button" className="hb" onClick={toggle} aria-label={phase === "playing" ? "Pause" : ended ? "Watch again" : "Play"}>
            {phase === "playing" ? <Pause aria-hidden /> : ended ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
          </button>
          <button type="button" className="hb" onClick={() => jumpTo(beat > 0 || ended ? sceneIdx : sceneIdx - 1)} aria-label="Previous chapter">
            <SkipBack aria-hidden />
          </button>
          <button type="button" className="hb" onClick={() => jumpTo(sceneIdx + 1)} disabled={sceneIdx >= SCENES.length - 1} aria-label="Next chapter">
            <SkipForward aria-hidden />
          </button>
          <div className="st-prog" role="group" aria-label="Chapters">
            {SCENES.map((s, i) => (
              <button
                type="button"
                key={s.id}
                className={cx("seg", i === sceneIdx && "is-cur")}
                onClick={() => jumpTo(i)}
                aria-label={`Chapter ${s.num}: ${s.title}`}
              >
                <i style={{ transform: `scaleX(${fill(i)})` }} />
                <span className="tip">
                  {s.num} · {s.title}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className={cx("hb wide", voicesOn && "on")} onClick={toggleVoices} aria-pressed={voicesOn} aria-label="Narrator voices">
            {voicesOn ? <Mic aria-hidden /> : <MicOff aria-hidden />}
            <span>Voices</span>
          </button>
          <button type="button" className={cx("hb wide", musicOn && "on")} onClick={toggleMusic} aria-pressed={musicOn} aria-label="Music">
            <Music aria-hidden />
            <span>Music</span>
          </button>
          {fsOk && (
            <button type="button" className="hb" onClick={toggleFs} aria-label={isFs ? "Exit fullscreen" : "Fullscreen"}>
              {isFs ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
