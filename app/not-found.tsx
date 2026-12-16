import Link from "next/link";
import { Card } from "@/components/ui/bits";

export default function NotFound() {
  return (
    <Card className="mx-auto mt-10 max-w-xl text-sm">
      <h1 className="text-lg font-semibold">That page does not exist</h1>
      <p className="mt-2 text-stone-700">Try the <Link className="underline" href="/">weekly brief</Link>, the <Link className="underline" href="/replay">Replay 2025</Link> or the <Link className="underline" href="/rivals">rivals</Link> page.</p>
    </Card>
  );
}
