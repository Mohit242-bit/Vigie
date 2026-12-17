import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Geist, Geist_Mono, Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { Shell } from "@/components/layout/Shell";

// Self-hosted at build time by next/font: visitors' browsers never call Google.
// Geist for reading, Instrument Serif for headlines, Geist Mono for the instrument readouts.
const sans = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-instrument", display: "swap" });
// The illustrated film keeps the faces it was drawn with. Not preloaded: only /film downloads them.
const film = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["SOFT", "WONK", "opsz"], display: "swap", preload: false });
const filmSans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap", preload: false });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://vigie-nu-six.vercel.app";
const DESCRIPTION = "A weekly market scan for founders: what your rivals changed, which events are worth your hours, which companies fit. Every quote checked against the page, every call left to you. Free AI only.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Vigie: the lookout spots, you steer", template: "%s · Vigie" },
  description: DESCRIPTION,
  applicationName: "Vigie",
  appleWebApp: { capable: true, title: "Vigie", statusBarStyle: "black-translucent" },
  openGraph: { type: "website", siteName: "Vigie", title: "Vigie: the lookout spots, you steer", description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image", title: "Vigie: the lookout spots, you steer", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#05070a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} ${film.variable} ${filmSans.variable} ${hand.variable}`}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
