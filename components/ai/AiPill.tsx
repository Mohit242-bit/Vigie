"use client";
import Link from "next/link";
import clsx from "clsx";
import { useAISettings } from "@/lib/settings";
import { useCapacity, nextResetLocal } from "@/lib/llm/useCapacity";
import { useOnDeviceStatus } from "@/lib/llm/useOnDevice";

/** Header indicator of what the AI can do right now. Always text, never colour alone. */
export function AiPill() {
  const ai = useAISettings();
  const { cap } = useCapacity();
  const own = Object.values(ai.byok).some(Boolean);
  const [device] = useOnDeviceStatus();
  const deviceOn = ai.onDevice !== "off" && device === "available";
  let tone: "green" | "amber" | "gray" = "gray", label = "AI …", title = "Checking the free AI capacity";
  if (ai.rulesOnly) { label = "Rules only"; title = "You turned AI off in Settings. Everything still works with plain rules."; }
  else if (own) { tone = "green"; label = "AI: your key"; title = "Your own free key is used first for AI requests."; }
  else if (cap && cap.lanes.length === 0 && deviceOn) { tone = "green"; label = "AI: on this device"; title = "No free AI key is set on this server, so the model built into Chrome answers on this computer, with no quota."; }
  else if (cap && cap.lanes.length === 0) { label = "Rules only"; title = "No free AI key is set on this server, so Vigie runs on plain rules. Paste your own free key in Settings to turn AI on."; }
  else if (cap) {
    if (cap.mode === "full") { tone = "green"; label = "AI ready"; title = "Several free AI models are available."; }
    else if (cap.mode === "limited") { tone = "amber"; label = "AI limited"; title = "The shared free AI quota is running low. Vigie falls back to plain rules when it runs out, and says so."; }
    else if (deviceOn) { tone = "green"; label = "AI: on this device"; title = `The shared free AI quota is used up for now (it resets at ${nextResetLocal()} your time). Meanwhile the model built into Chrome answers on this computer, with no quota.`; }
    else { tone = "amber"; label = "Rules only (AI quota used)"; title = `The shared free AI quota is used up for now. Scans still work with plain rules. It resets at ${nextResetLocal()} your time.`; }
  }
  return (
    <Link href="/settings#ai-capacity" title={title} aria-label={`${label}. ${title}`}
      className={clsx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium",
        tone === "green" && "border-emerald-300 bg-emerald-50 text-emerald-900",
        tone === "amber" && "border-amber-300 bg-amber-50 text-amber-900",
        tone === "gray" && "border-stone-300 bg-white text-stone-600")}>
      <span aria-hidden className={clsx("inline-block h-1.5 w-1.5 rounded-full", tone === "green" && "bg-emerald-500", tone === "amber" && "bg-amber-500", tone === "gray" && "bg-stone-400")} />
      {label}
    </Link>
  );
}
