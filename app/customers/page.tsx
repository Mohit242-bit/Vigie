"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { useProfile } from "@/lib/useProfile";
import { scoreAll, pickAccounts, weakAccounts } from "@/lib/customers/score";
import { revealedPreferences, vocabAttributes, suggestRubricChanges, applySuggestion } from "@/lib/customers/revealed";
import { draftOpener } from "@/lib/customers/openers";
import { saveDecision, addRejection } from "@/lib/store";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { Badge, Btn, Card, Empty, H1 } from "@/components/ui/bits";
import type { Account, OpenerDraft, Rubric } from "@/lib/types";
import { toast } from "@/components/ui/toast";

export default function Customers() {
  const profile = useProfile();
  const db = getDB();
  const [raw, setRaw] = useState<Account[] | null>(null);
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");
  const [openers, setOpeners] = useState<Record<string, OpenerDraft>>({});
  const decisions = useLiveQuery(() => db.decisions.where("lens").equals("customers").toArray(), [], []);
  const rubric = useLiveQuery(async () => (await db.rubric.get("current")) ?? { ...DEFAULT_RUBRIC, id: "current" as const }, [], undefined);
  useEffect(() => { fetch("/api/customers/hn").then((r) => r.json()).then((j) => { setRaw(j.accounts ?? []); setTitle(j.title ?? (j.cached ? "saved copy" : "")); if (!j.ok) setErr("Couldn't reach Hacker News and there's no saved copy."); }).catch(() => setErr("Couldn't load accounts.")); }, []);
  const decided = useMemo(() => new Map(decisions.map((d) => [d.itemId, d.choice])), [decisions]);
  const scored = useMemo(() => (raw && rubric ? scoreAll(raw, rubric) : []), [raw, rubric]);
  const needs = useMemo(() => pickAccounts(scored, new Set(decided.keys())), [scored, decided]);
  const weak = useMemo(() => (needs.length ? [] : weakAccounts(scored, new Set(decided.keys()))), [scored, decided, needs]);
  const lifts = useMemo(() => revealedPreferences(scored, new Map([...decided].filter(([, c]) => c === "accept" || c === "reject").map(([k, v]) => [k, v as "accept" | "reject"])), (a) => vocabAttributes(a.text)), [scored, decided]);
  const sugg = useMemo(() => (rubric ? suggestRubricChanges(lifts, rubric as Rubric) : []), [lifts, rubric]);
  if (profile === undefined) return null;
  if (!profile) return <><h1 className="sr-only">Customers</h1><Empty>Set up your startup first: paste your website and Vigie fills it in. <Link className="underline" href="/start">Scan your market</Link></Empty></>;
  async function decide(a: Account, choice: "accept" | "reject") {
    await db.accounts.put({ ...a, status: "decided", opener: openers[a.id] ?? a.opener });
    await saveDecision({ lens: "customers", itemId: a.id, choice });
    if (choice === "reject") await addRejection("customers", a.id, "rule", "you rejected it");
    toast(choice === "accept" ? `Marked ${a.company} a good fit.` : "Marked not a fit. It stays in the Decision log.");
  }
  async function opener(a: Account) { const d = await draftOpener(a, profile!.oneLiner); setOpeners((o) => ({ ...o, [a.id]: d })); }
  async function apply(i: number) { if (!rubric) return; const next = applySuggestion(rubric as Rubric, sugg[i]); await db.rubric.put({ ...next, id: "current" }); await saveDecision({ lens: "icp", itemId: sugg[i].attr, choice: "approve", reason: `${sugg[i].kind} ${sugg[i].label}` }); }
  return (
    <div>
      <H1 sub={`Companies hiring right now (${title || "Hacker News Who is hiring"}), scored against your ideal-customer rubric. Company-level only: no people are shown or stored.`}>Customers</H1>
      {err && <p className="mb-3 text-sm text-red-700">{err}</p>}
      {!raw && !err && <p className="text-sm text-stone-500">Reading this month's hiring thread…</p>}
      <div className="space-y-3">
        {needs.map((a) => (
          <Card key={a.id}>
            <div className="flex items-start gap-2"><div className="flex-1"><a className="font-medium hover:underline" href={a.postUrl} target="_blank" rel="noopener noreferrer">{a.company}</a><span className="ml-2 text-xs text-stone-500">match {Math.round(a.score * 100)}%</span></div></div>
            <div className="mt-2 space-y-1">{a.matches.map((m) => <p key={m.attributeKey} className="text-xs text-stone-700"><Badge tone="green">{rubric?.attributes.find((x) => x.key === m.attributeKey)?.label ?? m.attributeKey}</Badge> “{m.snippet}”</p>)}</div>
            {openers[a.id] && <div className="mt-2 rounded bg-stone-50 p-2 text-sm">{openers[a.id].sentences.length ? openers[a.id].sentences.map((s, i) => <p key={i} className={s.supported ? "" : "text-amber-800"}>{s.text} {!s.supported && <Badge tone="amber">not supported by the post: edit or delete</Badge>}</p>) : <p className="text-stone-500">No grounded evidence to write from.</p>}<p className="mt-1 text-xs text-stone-500">A draft for you to edit. Vigie never sends it.</p></div>}
            <div className="mt-3 flex gap-2"><Btn variant="primary" onClick={() => decide(a, "accept")}>Good fit</Btn><Btn onClick={() => decide(a, "reject")}>Not a fit</Btn><Btn variant="ghost" onClick={() => opener(a)}>Draft opener</Btn></div>
          </Card>
        ))}
        {raw && !needs.length && <Empty>No strong matches left. Loosen the rubric below, or come back next month.</Empty>}
        {weak.length > 0 && <p className="text-xs text-stone-500">Closest companies, each matching one signal only (weak matches):</p>}
        {weak.map((a) => (
          <Card key={a.id}>
            <div className="flex items-start gap-2"><a className="flex-1 font-medium hover:underline" href={a.postUrl} target="_blank" rel="noopener noreferrer">{a.company}</a><Badge tone="amber">Weak match: one signal</Badge></div>
            <div className="mt-2 space-y-1">{a.matches.map((m) => <p key={m.attributeKey} className="text-xs text-stone-700"><Badge tone="green">{rubric?.attributes.find((x) => x.key === m.attributeKey)?.label ?? m.attributeKey}</Badge> “{m.snippet}”</p>)}</div>
            <div className="mt-3 flex gap-2"><Btn onClick={() => decide(a, "accept")}>Good fit</Btn><Btn onClick={() => decide(a, "reject")}>Not a fit</Btn></div>
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <h2 className="font-medium">What you say you want vs what you pick</h2>
        {lifts.length ? <ul className="mt-2 space-y-1 text-sm">{lifts.slice(0, 5).map((l) => <li key={l.attr}>“{l.attr}”: you accepted {Math.round(l.acceptRateWith * 100)}% of companies with it, against {Math.round(l.baseRate * 100)}% overall (×{l.lift}, n={l.nWith}).</li>)}</ul> : <p className="mt-1 text-sm text-stone-600">Needs at least 8 decisions with 3 accepts and 3 rejects before it says anything.</p>}
        {sugg.map((s, i) => <p key={i} className="mt-2 flex items-center gap-2 text-sm">Suggestion: {s.kind} “{s.label}”{s.from != null ? ` from ${s.from} to ${s.to}` : ` (weight ${s.to})`} <Btn onClick={() => apply(i)}>Apply</Btn></p>)}
      </Card>
      <Card className="mt-4">
        <h2 className="font-medium">Your rubric (v{rubric?.version})</h2>
        <ul className="mt-2 text-sm text-stone-700">{rubric?.attributes.map((a) => <li key={a.key}>{a.kind === "disqualifier" ? "✗" : `+${a.weight}`} {a.label} <span className="text-xs text-stone-500">({a.keywords.join(", ")})</span></li>)}</ul>
      </Card>
    </div>
  );
}
