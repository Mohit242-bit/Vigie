import type { Metadata } from "next";
import { PitchPlayer } from "@/components/film/PitchPlayer";

export const metadata: Metadata = { title: "The pitch", description: "The drawn part of Vigie's demo video, frame by frame.", robots: { index: false, follow: false } };

export default function PitchPage() {
  return <PitchPlayer />;
}
