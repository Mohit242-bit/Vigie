import type { Metadata } from "next";
import { QuickStart } from "@/components/start/QuickStart";

export const metadata: Metadata = {
  title: "Scan your market",
  description: "Paste your website and your rivals'. Vigie reads their pages now and shows what they shipped and what they charge, every quote checked.",
};

export default function StartPage() {
  return <QuickStart />;
}
