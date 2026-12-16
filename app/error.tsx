"use client";
import Link from "next/link";
import { Btn, Card } from "@/components/ui/bits";

// Route-level error boundary (Next 16 passes `retry`). Vigie keeps everything in the browser, so a crash never loses data.
export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <Card className="mx-auto mt-10 max-w-xl text-sm" role="alert">
      <h1 className="text-lg font-semibold">Something went wrong on this page</h1>
      <p className="mt-2 text-stone-700">Your data is safe: it lives in this browser, not on a server. Try again, or go back to the brief.</p>
      {digest && <p className="mt-1 text-xs text-stone-500">Reference: {digest}</p>}
      <div className="mt-3 flex gap-2">
        <Btn variant="primary" onClick={() => retry()}>Try again</Btn>
        <Link href="/"><Btn>Back to the brief</Btn></Link>
      </div>
    </Card>
  );
}
