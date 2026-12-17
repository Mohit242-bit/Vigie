"use client";
import { useEffect, useState } from "react";

type Toast = { id: number; text: string };

/** Confirms a decision the moment it is logged, the way a payments app confirms a transfer. Safe to call outside the browser. */
export function toast(text: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("vigie:toast", { detail: { text } }));
}

type Choice = "act" | "watch" | "ignore";
const SAID: Record<Choice, string> = { act: "act on it", watch: "keep watching", ignore: "ignore it" };

/** Shared wording for a logged call, so every page confirms the same way. `gut` is the call made before the AI's read was shown. */
export function callToast(choice: Choice, confidence: number, gut?: Choice) {
  const pct = Math.round(confidence * 100);
  const changed = gut && gut !== choice ? ` Your gut said ${SAID[gut]}: the evidence changed your mind.` : "";
  const same = gut === choice ? ", same as your gut" : "";
  if (choice === "act") return toast(`Logged: act on it, ${pct}% sure${same}.${changed || " A tripwire will show whether you were right."}`);
  if (choice === "watch") return toast(`Logged: keep watching, ${pct}% sure${same}.${changed}`);
  return toast(`Ignored${same}.${changed || " It stays in the Decision log if you change your mind."}`);
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    let n = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const on = (e: Event) => {
      const id = ++n;
      setItems((s) => [...s.slice(-1), { id, text: (e as CustomEvent<{ text: string }>).detail.text }]);
      const t = setTimeout(() => { setItems((s) => s.filter((x) => x.id !== id)); timers.delete(t); }, 4600);
      timers.add(t);
    };
    window.addEventListener("vigie:toast", on);
    return () => { window.removeEventListener("vigie:toast", on); timers.forEach(clearTimeout); };
  }, []);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4 md:bottom-8">
      {items.map((t) => (
        <div key={t.id} className="toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-ink/[0.1] bg-[#161c22]/95 py-2.5 pl-2.5 pr-4 text-[13.5px] leading-snug text-ink shadow-[0_24px_48px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl">
          <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-kelp text-night">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17.5 19 7" /></svg>
          </span>
          {t.text}
        </div>
      ))}
    </div>
  );
}
