"use client";
import { useEffect, useState } from "react";
import { enterDemo } from "@/lib/demo";

/** Only same-site paths: never an absolute URL or a protocol-relative one (no open redirect). */
function safeNext(raw: string | null): string {
  return raw && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(raw) ? raw : "/";
}

/** A link that opens the demo workspace in one click: /demo, or /demo?next=/rivals to land on a page. */
export default function DemoPage() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const next = safeNext(new URLSearchParams(window.location.search).get("next"));
    enterDemo().then(() => window.location.replace(next), () => setFailed(true));
  }, []);
  return (
    <div className="py-16 text-center" aria-live="polite">
      {failed
        ? <p className="text-sm text-ink">This browser blocked local storage, which the demo needs (private mode can do this). Try a normal window.</p>
        : <p className="font-display text-2xl text-ink">Opening the demo workspace…</p>}
    </div>
  );
}
