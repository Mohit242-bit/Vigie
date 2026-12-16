import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: "The story",
  description: "Vigie reads your rivals' pages, the events worth your hours and the companies that fit, every week, on free AI. It quotes the page word for word and leaves every call to you.",
};

export default function WelcomePage() {
  return <Landing />;
}
