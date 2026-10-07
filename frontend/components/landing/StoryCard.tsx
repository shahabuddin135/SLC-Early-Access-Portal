"use client";

import { useRef } from "react";
import Link from "next/link";
import { filmSeconds } from "@/components/story/script";

// The hero's way into the short film: a real frame from it, its true running
// time, and a silent montage that plays only while the card is hovered or
// focused (no idle motion on the page). Both media files are rendered by
// video/render.mjs --format teaser.
const runtime = (() => {
  const s = Math.round(filmSeconds());
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
})();

export default function StoryCard({ className }: { className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const play = () => {
    const v = video.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().catch(() => {});
  };
  const stop = () => video.current?.pause();

  return (
    <Link
      href="/story"
      className={`story-card ${className ?? ""}`}
      onMouseEnter={play}
      onMouseLeave={stop}
      onFocus={play}
      onBlur={stop}
      aria-label={`Watch the SLC story, a ${runtime} short film with narration and music`}
    >
      <span className="sc-thumb">
        <video ref={video} src="/story/preview.mp4" poster="/story/thumb.jpg" muted loop playsInline preload="none" aria-hidden />
        <span className="sc-play" aria-hidden>
          <svg width="14" height="16" viewBox="0 0 14 16" fill="currentColor">
            <path d="M0 0l14 8-14 8z" />
          </svg>
        </span>
        <span className="sc-dur">{runtime}</span>
      </span>
      <span className="sc-text">
        <span className="sc-kicker">
          <i aria-hidden /> New · a short film
        </span>
        <span className="sc-title">Watch the SLC story</span>
        <span className="sc-sub">Claude Code, a builder, and one night under the moon. Sound on.</span>
      </span>

      <style>{`
        .story-card {
          display: inline-flex;
          align-items: stretch;
          gap: clamp(12px, 1.4vw, 18px);
          max-width: 100%;
          padding: clamp(7px, 0.8vw, 10px);
          padding-right: clamp(14px, 1.6vw, 22px);
          margin-top: clamp(16px, 2vw, 26px);
          background: linear-gradient(120deg, #1C150F 0%, #23163F 55%, #3B1F5E 100%);
          color: #F7F2EA;
          text-decoration: none;
          box-shadow: 0 16px 36px -14px rgba(43,28,92,0.55), inset 0 0 0 1px rgba(255,255,255,0.06);
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .story-card:hover, .story-card:focus-visible {
          text-decoration: none;
          transform: translateY(-2px);
          box-shadow: 0 22px 44px -14px rgba(124,58,237,0.55), inset 0 0 0 1px rgba(255,107,51,0.5);
        }
        .story-card:focus-visible { outline: 2px solid #FF4500; outline-offset: 3px; }
        .sc-thumb {
          position: relative;
          flex-shrink: 0;
          width: clamp(118px, 12.5vw, 176px);
          aspect-ratio: 16 / 9;
          overflow: hidden;
          background: #0B0A27 url("/story/thumb.jpg") center / cover no-repeat;
        }
        .sc-thumb video {
          position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
          transition: transform 0.4s ease;
        }
        .story-card:hover .sc-thumb video { transform: scale(1.04); }
        .sc-play {
          position: absolute; left: 50%; top: 50%;
          width: clamp(30px, 3vw, 40px); height: clamp(30px, 3vw, 40px);
          display: grid; place-items: center; padding-left: 3px;
          transform: translate(-50%, -50%);
          color: #fff;
          background: linear-gradient(135deg, #FF6B33, #FF3D8B);
          box-shadow: 0 6px 18px rgba(255,61,139,0.45);
          transition: transform 0.25s ease, opacity 0.25s ease;
        }
        .story-card:hover .sc-play { transform: translate(-50%, -50%) scale(1.12); opacity: 0.92; }
        .sc-dur {
          position: absolute; right: 5px; bottom: 5px;
          padding: 2px 5px;
          font-family: var(--font-mono), monospace; font-size: 0.62rem; letter-spacing: 0.04em;
          color: #fff; background: rgba(5,4,15,0.78);
        }
        .sc-text {
          display: flex; flex-direction: column; justify-content: center; gap: 4px;
          min-width: 0;
        }
        .sc-kicker {
          display: inline-flex; align-items: center; gap: 7px;
          font-family: var(--font-mono), monospace;
          font-size: clamp(0.56rem, 0.9vw, 0.64rem); letter-spacing: 0.16em; text-transform: uppercase;
          color: #FFB36B;
        }
        .sc-kicker i { width: 7px; height: 7px; background: #FF4500; box-shadow: 0 0 10px #FF4500; }
        .sc-title {
          font-family: var(--font-display), system-ui, sans-serif;
          font-size: clamp(0.95rem, 1.5vw, 1.2rem); font-weight: 600; letter-spacing: -0.01em;
          background: linear-gradient(95deg, #FFF4D6, #FFB36B 50%, #FF6B9A);
          -webkit-background-clip: text; background-clip: text; color: transparent;
          white-space: nowrap;
        }
        .sc-sub {
          font-family: var(--font-display), system-ui, sans-serif;
          font-size: clamp(0.68rem, 1vw, 0.8rem); line-height: 1.4;
          color: rgba(247,242,234,0.66);
        }
      `}</style>
    </Link>
  );
}
