"use client";
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { verifyChain, type ChainReport } from "@/lib/rivals/receipts";
import { Btn, Card } from "@/components/ui/bits";
import type { Decision } from "@/lib/types";

/** Judgment receipts: each decision carries the hash of the one before it. Checked in the browser; nothing is uploaded. */
export function ReceiptsCard() {
  const db = getDB();
  const rows = useLiveQuery(() => db.decisions.orderBy("createdAt").toArray(), [], []) ?? [];
  const [file, setFile] = useState<{ name: string; rep: ChainReport } | null>(null);
  const [bad, setBad] = useState("");
  const [mine, setMine] = useState<ChainReport | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const hashed = rows.filter((r) => r.hash).length;
  const say = (r: ChainReport) => r.ok ? `Chain intact: ${r.checked} receipt${r.checked === 1 ? "" : "s"} checked${r.legacy ? `, ${r.legacy} older decision${r.legacy === 1 ? "" : "s"} without one` : ""}.` : `Chain broken at receipt ${(r.brokenAt ?? 0) + 1}: ${r.reason}.`;
  function download() {
    const blob = new Blob([JSON.stringify({ app: "vigie", kind: "judgment-receipts", exportedAt: new Date().toISOString(), decisions: rows }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "vigie-judgment-receipts.json"; a.click(); URL.revokeObjectURL(a.href);
  }
  async function check(f: File | undefined) {
    setBad(""); setFile(null);
    if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.decisions)) throw new Error("x"); setFile({ name: f.name, rep: await verifyChain(j.decisions as Decision[]) }); } catch { setBad("That file is not a Vigie receipts export."); }
  }
  return (
    <Card className="mb-4 text-sm" data-testid="receipts">
      <h2 className="font-medium">Judgment receipts</h2>
      <p className="mt-1 text-stone-700">Each decision you make is stored with the hash of the one before it, so your record of what you decided, how sure you were and when cannot be quietly rewritten. It shows casual edits; it is not tamper-proof, since anyone who recomputes the whole chain could forge it. Everything is checked in this browser.</p>
      <p className="mt-2">{hashed ? `${hashed} receipt${hashed === 1 ? "" : "s"} so far.` : "No receipts yet. Your next decision starts the chain."}{mine && <b className="ml-1">{say(mine)}</b>}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn onClick={async () => setMine(await verifyChain(rows))}>Check my chain</Btn>
        <Btn onClick={download} disabled={!rows.length}>Download receipts (JSON)</Btn>
        <Btn variant="ghost" onClick={() => input.current?.click()}>Check a file</Btn>
        <input ref={input} type="file" accept="application/json,.json" className="sr-only" aria-label="Receipts file to check" onChange={(e) => check(e.target.files?.[0])} />
      </div>
      {file && <p className="mt-2"><b>{file.name}:</b> {say(file.rep)}</p>}
      {bad && <p className="mt-2 text-red-700">{bad}</p>}
    </Card>
  );
}
