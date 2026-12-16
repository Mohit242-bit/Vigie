import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { Shell } from "@/components/layout/Shell";

// Self-hosted at build time by next/font: visitors' browsers never call Google.
const display = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["SOFT", "WONK", "opsz"], display: "swap" });
const sans = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const hand = Caveat({ subsets: ["latin"], variable: "--font-caveat", display: "swap" });

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://vigie-nu-six.vercel.app";
const DESCRIPTION = "A weekly market scan for founders: what your rivals changed, which events are worth your hours, which companies fit. Every quote checked against the page, every call left to you. Free AI only.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Vigie: the lookout spots, you steer", template: "%s · Vigie" },
  description: DESCRIPTION,
  applicationName: "Vigie",
  openGraph: { type: "website", siteName: "Vigie", title: "Vigie: the lookout spots, you steer", description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image", title: "Vigie: the lookout spots, you steer", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#13213a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${hand.variable}`}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
