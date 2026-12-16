import type { Metadata } from "next";
import { Film } from "@/components/film/Film";

export const metadata: Metadata = { title: "The film", description: "Vigie in under three minutes: a cartoon drawn in code. The lookout spots, you steer." };

export default function FilmPage() {
  return <Film />;
}
