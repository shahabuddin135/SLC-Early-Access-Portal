import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Silkscreen } from "next/font/google";
import StoryFilm from "@/components/story/StoryFilm";
import "./story.css";

// Self-hosted by next/font, like the rest of the site's fonts, so the strict
// `font-src 'self'` CSP holds. The film binds its own variables instead of
// the layout's --font-display / --font-mono: globals.css redefines those on
// :root in terms of themselves, which leaves them empty at runtime.
const sans = Inter({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700", "800"],
  variable: "--st-sans",
  display: "swap",
});
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--st-mono", display: "swap" });
const pixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-pixel", display: "swap" });

const description =
  "A builder and Claude Code, one long night under the moon — and how SLC turned ideas into Wise Manager, Wise Classrooms, and this very site. A short film by WeWise Labs.";

export const metadata: Metadata = {
  title: "The SLC Story — WeWise Labs",
  description,
  openGraph: {
    title: "The SLC Story — specs, not vibes.",
    description,
    type: "video.other",
  },
  twitter: {
    card: "summary_large_image",
    title: "The SLC Story — specs, not vibes.",
    description,
  },
};

export default function StoryPage() {
  return (
    <div className={`${sans.variable} ${mono.variable} ${pixel.variable}`}>
      <StoryFilm />
    </div>
  );
}
