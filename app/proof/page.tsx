import type { Metadata } from "next";
import { StormDrill } from "@/components/proof/StormDrill";

export const metadata: Metadata = {
  title: "Storm drill",
  description: "Try to fool Vigie: make up a quote, pull the plug on the AI, hide an instruction in a rival's page. Each drill runs the app's own code in your browser.",
};

export default function Proof() {
  return <StormDrill />;
}
