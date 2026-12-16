"use client";
import clsx from "clsx";
import { useCapacity, nextResetLocal } from "@/lib/llm/useCapacity";
import { Badge, Btn, Card } from "@/components/ui/bits";

const MODE: Record<string, { label: string; tone: "green" | "amber" | "gray"; text: string }> = {
  full: { label: "Full", tone: "green", text: "Several independent free models are ready. One running dry changes nothing for you." },
  limited: { label: "Limited", tone: "amber", text: "One or two free models are left. Vigie still answers, and falls back to plain rules when they run out." },
  rules_only: { label: "Rules only", tone: "amber", text: "Every free model is spent or cooling down. Scans work with plain rules and say so." },
};
const STATE: Record<string, { label: string; tone: "green" | "amber" | "gray" | "red" }> = {
  ready: { label: "ready", tone: "green" }, cooling: { label: "cooling", tone: "amber" }, spent: { label: "day budget used", tone: "amber" }, off: { label: "no key", tone: "gray" },
};
const mmss = (s?: number) => (s == null ? "" : s >= 3600 ? `${Math.round(s / 3600)} h` : s >= 90 ? `${Math.round(s / 60)} min` : `${s}s`);

export function CapacityPanel() {
  const { cap, refresh } = useCapacity(30_000);
  if (!cap) return <p className="text-xs text-stone-500" role="status">Checking AI capacity…</p>;
  const noKeys = cap.lanes.length === 0;
  const m = noKeys ? { label: "No key set", tone: "gray" as const, text: "No free AI key is configured on this server, so Vigie runs on plain rules. Everything works, with plainer wording." } : (MODE[cap.mode] ?? MODE.rules_only);
  const lanes = [...cap.lanes].sort((a, b) => a.provider.localeCompare(b.provider) || Math.max(b.rank.deep, b.rank.cheap) - Math.max(a.rank.deep, a.rank.cheap));
  return (
    <Card className="mt-4 space-y-3" id="ai-capacity">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-medium">AI capacity right now</h2>
        <Badge tone={m.tone}>{m.label}</Badge>
        <Btn className="ml-auto !px-2 !py-1 text-xs" onClick={() => void refresh()}>Refresh</Btn>
      </div>
      <p className="text-xs text-stone-600">{m.text}</p>
      {lanes.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Free AI models this server can use, their state, and today's usage</caption>
            <thead><tr className="border-b border-stone-200 text-stone-500"><th className="py-1 pr-3 font-medium">Provider · model</th><th className="py-1 pr-3 font-medium">State</th><th className="py-1 text-right font-medium">Used today</th></tr></thead>
            <tbody>
              {lanes.map((l) => {
                const s = STATE[l.state] ?? STATE.off;
                return (
                  <tr key={l.id} className="border-b border-stone-100">
                    <td className="py-1 pr-3"><span className="font-medium">{l.provider}</span> · <span className="font-mono">{l.model}</span></td>
                    <td className="py-1 pr-3"><Badge tone={s.tone}>{s.label}{l.state === "cooling" && l.cooldownSec ? ` ${mmss(l.cooldownSec)}` : ""}</Badge>{l.state === "cooling" && l.reason ? <span className="ml-1 text-stone-500">{l.reason}</span> : null}</td>
                    <td className={clsx("py-1 text-right tabular-nums", l.state === "spent" && "text-amber-800")}>{l.usedToday}{l.dailyBudget != null ? ` / ${l.dailyBudget}` : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="text-xs text-stone-600">This deployment has no free AI key configured, so Vigie runs on plain rules. Add keys (see the README) or paste your own below.</p>}
      <ul className="list-disc space-y-0.5 pl-5 text-xs text-stone-600">
        {!noKeys && cap.callsLeftToday != null && <li>About <b>{cap.callsLeftToday.toLocaleString()}</b> AI calls left today across all models. Budgets reset at 00:00 UTC ({nextResetLocal()} your time).</li>}
        {!noKeys && cap.shared && <li>To keep the shared keys alive for everyone, each visitor gets {cap.shared.perIp} AI calls a day and the whole demo {cap.shared.global}. Your own key skips both limits.</li>}
        {!noKeys && cap.bakedEntries != null && <li>{cap.bakedEntries > 0 ? `${cap.bakedEntries} AI answers for the demo story are pre-saved: playing the story spends no quota at all.` : "The demo story's AI answers are not pre-saved on this deployment, so the first visitor to play it spends a few calls and later visitors reuse them."}</li>}
        {cap.kv && <li>Limits are tracked {cap.kv.kind === "upstash" ? "in a shared store, so every server instance sees the same counters" : "in this server's memory (they reset if the server restarts)"}{cap.kv.degraded ? ". The shared store is unreachable right now, so counters are local." : "."}</li>}
      </ul>
      <p className="text-xs text-stone-500">How it stays up: every free model has its own per-minute and per-day limit. Vigie spreads requests over all of them, reads each limit from the provider's own error messages, rests a model that says "slow down", and falls back to plain rules, never to a blank page.</p>
    </Card>
  );
}
