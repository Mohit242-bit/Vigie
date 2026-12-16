"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDB } from "@/lib/db";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { Btn, Card, H1 } from "@/components/ui/bits";
import type { FounderProfile, GoalPreset } from "@/lib/types";

const GOALS: [GoalPreset, string][] = [["raise_money", "Raise money"], ["find_customers", "Find customers"], ["learn_network", "Learn and network"], ["build_credibility", "Build credibility"]];
const input = "w-full rounded border border-stone-300 px-2 py-1.5 text-sm";

export default function Onboarding() {
  const router = useRouter();
  const [f, setF] = useState({ startupName: "", oneLiner: "", productDescription: "", tags: "", stage: "pre-seed" as FounderProfile["stage"], student: false, cityQ: "", goal: "raise_money" as GoalPreset, online: true, hours: 12, icp: "", manual: 150 });
  const [geo, setGeo] = useState<{ city: string; state: string; countryCode: string; lat: number; lon: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { getDB().profile.get("me").then((p) => p && setF({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: p.sectorTags.join(", "), stage: p.stage, student: p.isStudentFounder, cityQ: p.home.city, goal: p.goalPreset, online: p.acceptOnline, hours: p.monthlyEventHours, icp: p.icpText, manual: p.manualMinutesPerWeek ?? 150 }) && setGeo(p.home)); }, []);
  async function resolve() {
    setGeoMsg("");
    const j = await (await fetch(`/api/geo/resolve?q=${encodeURIComponent(f.cityQ)}`)).json();
    if (j.ok && j.confidence === "city" && j.lat != null) { setGeo({ city: j.city, state: j.state ?? "", countryCode: j.countryCode, lat: j.lat, lon: j.lon }); setGeoMsg(`Using ${j.city}${j.state ? ", " + j.state : ""}, ${j.countryCode}`); }
    else setGeoMsg("Couldn't find that place. Try the nearest big city.");
  }
  async function save() {
    if (!f.startupName.trim() || !f.oneLiner.trim()) return setErr("Add your startup name and a one-line description.");
    if (!geo) return setErr("Pick your home city (press Find).");
    const tags = f.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    const p: FounderProfile = { id: "me", startupName: f.startupName.trim(), oneLiner: f.oneLiner.trim(), productDescription: f.productDescription.trim(), sectorTags: tags, stage: f.stage, isStudentFounder: f.student, home: geo, goalPreset: f.goal, acceptOnline: f.online, monthlyEventHours: f.hours, icpText: f.icp.trim(), manualMinutesPerWeek: Math.max(0, Math.round(f.manual)) || undefined };
    const db = getDB();
    await db.profile.put(p);
    if (!(await db.rubric.get("current"))) await db.rubric.put({ ...DEFAULT_RUBRIC, id: "current" });
    router.push("/");
  }
  const row = (label: string, el: React.ReactNode) => <label className="block text-sm"><span className="mb-1 block text-stone-600">{label}</span>{el}</label>;
  return (
    <div className="max-w-xl">
      <H1 sub="Used only in this browser. Vigie needs it to rank things for you.">Your startup</H1>
      <Card className="space-y-3">
        {row("Startup name", <input className={input} value={f.startupName} onChange={(e) => setF({ ...f, startupName: e.target.value })} />)}
        {row("One line: what it does, for whom", <input className={input} value={f.oneLiner} onChange={(e) => setF({ ...f, oneLiner: e.target.value })} />)}
        {row("Sector tags (comma-separated, e.g. ai, fintech)", <input className={input} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} />)}
        {row("Ideal customer, in a sentence", <textarea className={input} rows={2} value={f.icp} onChange={(e) => setF({ ...f, icp: e.target.value })} />)}
        {row("Home city", <div className="flex gap-2"><input className={input} value={f.cityQ} onChange={(e) => setF({ ...f, cityQ: e.target.value })} /><Btn onClick={resolve}>Find</Btn></div>)}
        {geoMsg && <p className="text-xs text-stone-600">{geoMsg}</p>}
        {row("Main goal right now", <select className={input} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value as GoalPreset })}>{GOALS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}
        {row("Stage", <select className={input} value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as FounderProfile["stage"] })}>{["idea", "pre-seed", "seed", "series-a+"].map((s) => <option key={s}>{s}</option>)}</select>)}
        {row("Hours per month you can spend on events", <input type="number" min={0} max={200} className={input} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} />)}
        {row("Minutes a week you spend today, by hand, checking rivals, events and possible customers (your estimate; Vigie measures its own side)", <input type="number" min={0} max={2000} className={input} value={f.manual} onChange={(e) => setF({ ...f, manual: Number(e.target.value) })} />)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.online} onChange={(e) => setF({ ...f, online: e.target.checked })} /> Online events are fine</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.student} onChange={(e) => setF({ ...f, student: e.target.checked })} /> I'm a current student (some programs require it)</label>
        {err && <p className="text-sm text-red-700">{err}</p>}
        <Btn variant="primary" onClick={save}>Save and open my brief</Btn>
      </Card>
    </div>
  );
}
