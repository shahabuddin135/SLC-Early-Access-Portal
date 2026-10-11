import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Silkscreen } from "next/font/google";
import localFont from "next/font/local";
import ShortFilm from "@/components/short/ShortFilm";
import "../story.css";
import "./short.css";

// Self-hosted by next/font (the site's CSP is font-src 'self'), bound to the
// short's own variables for the same reason as the long film's.
const sans = Inter({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--sh-sans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "700"], variable: "--sh-mono", display: "swap" });
const pixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-pixel", display: "swap" });
// Permanent Marker (Apache 2.0), kept in the repo: the sticky notes' handwriting
const marker = localFont({ src: "./fonts/permanent-marker.woff2", variable: "--sh-marker", display: "swap" });

const description = "Every session, Claude meets you for the first time. So you write it a letter. A one-minute short about SLC, by WeWise Labs.";

export const metadata: Metadata = {
  title: "Have we met? — an SLC short",
  description,
  openGraph: { title: "Have we met?", description, type: "video.other" },
  twitter: { card: "summary_large_image", title: "Have we met?", description },
};

export default function ShortPage() {
  return (
    <div className={`${sans.variable} ${mono.variable} ${pixel.variable} ${marker.variable}`}>
      <ShortFilm />
    </div>
  );
}
