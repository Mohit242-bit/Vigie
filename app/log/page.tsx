"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { overturnRejection } from "@/lib/store";
import { Badge, Btn, Card, Empty, H1 } from "@/components/ui/bits";
import { ReceiptsCard } from "@/components/brief/ReceiptsCard";

export default function Log() {
  const db = getDB();
  const rej = useLiveQuery(() => db.rejections.orderBy("createdAt").reverse().toArray(), [], []) ?? [];
  const dec = useLiveQuery(() => db.decisions.orderBy("createdAt").reverse().limit(50).toArray(), [], []) ?? [];
  const calls = useLiveQuery(() => db.llmCalls.toArray(), [], []) ?? [];
  const tokens = calls.reduce((n, c) => n + c.tokensIn + c.tokensOut, 0);
  const fresh = calls.filter((c) => !c.cached && c.provider !== "rules").length;
  return (
    <div>
      <H1 sub="Everything Vigie dropped, and why. If it got one wrong, put it back.">Decision log</H1>
      <Card className="mb-4 text-sm">AI usage: {calls.length} calls, {fresh} fresh, {calls.filter((c) => c.cached).length} cached, {calls.filter((c) => c.provider === "rules").length} rules-only · {tokens.toLocaleString()} tokens.</Card>
      <ReceiptsCard />
      <h2 className="mb-2 font-medium">Filtered out ({rej.filter((r) => !r.overturned).length})</h2>
      <div className="space-y-2">
        {rej.filter((r) => !r.overturned).map((r) => <Card key={r.id} className="flex items-center gap-2 text-sm"><Badge>{r.lens}</Badge><Badge tone={r.by === "ai" ? "blue" : "gray"}>{r.by === "ai" ? "AI" : "rule"}</Badge><span className="flex-1">{r.reason}</span><Btn variant="ghost" onClick={() => overturnRejection(r)}>Put back</Btn></Card>)}
        {!rej.length && <Empty>Nothing filtered yet.</Empty>}
      </div>
      <h2 className="mb-2 mt-6 font-medium">Your recent decisions</h2>
      <div className="space-y-1 text-sm">{dec.map((d) => <p key={d.id} className="text-stone-700"><Badge>{d.lens}</Badge> {d.choice}{d.confidence ? ` · ${Math.round(d.confidence * 100)}% sure` : ""}{d.reason ? ` · ${d.reason}` : ""} <span className="text-xs text-stone-400">{d.createdAt.slice(0, 10)}</span></p>)}{!dec.length && <Empty>No decisions yet.</Empty>}</div>
    </div>
  );
}
