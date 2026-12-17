"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDB } from "@/lib/db";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { rubricFromProfile } from "@/lib/customers/rubricFromProfile";
import { Btn, Card, H1 } from "@/components/ui/bits";
import type { FounderProfile, GoalPreset } from "@/lib/types";

const GOALS: [GoalPreset, string][] = [["raise_money", "Raise money"], ["find_customers", "Find customers"], ["learn_network", "Learn and network"], ["build_credibility", "Build credibility"]];
const STAGES: [FounderProfile["stage"], string][] = [["idea", "Idea"], ["pre-seed", "Pre-seed"], ["seed", "Seed"], ["series-a+", "Series A+"]];
const STEPS = ["Your startup", "Your customer", "Your week"] as const;
const input = "w-full rounded-xl border px-3.5 py-2.5 text-[15px]";
type Geo = { city: string; state: string; countryCode: string; lat: number; lon: number };

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={value === v
            ? "rounded-full border border-brass-bright/60 bg-brass-soft px-4 py-2 text-[14px] font-medium text-ink"
            : "rounded-full border border-ink/[0.13] px-4 py-2 text-[14px] text-ink-soft transition-colors hover:border-ink/30 hover:text-ink"}>{l}</button>
      ))}
    </div>
  );
}

/** Setup in three short steps. Everything stays in this browser. */
export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ startupName: "", oneLiner: "", productDescription: "", tags: "", stage: "pre-seed" as FounderProfile["stage"], student: false, cityQ: "", goal: "raise_money" as GoalPreset, online: true, hours: 12, icp: "", manual: 150 });
  const [geo, setGeo] = useState<Geo | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { getDB().profile.get("me").then((p) => p && setF({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: p.sectorTags.join(", "), stage: p.stage, student: p.isStudentFounder, cityQ: p.home.city, goal: p.goalPreset, online: p.acceptOnline, hours: p.monthlyEventHours, icp: p.icpText, manual: p.manualMinutesPerWeek ?? 150 }) && setGeo(p.home)); }, []);

  async function resolve(): Promise<Geo | null> {
    setGeoMsg("");
    if (!f.cityQ.trim()) { setGeoMsg("Type your city first."); return null; }
    const j = await (await fetch(`/api/geo/resolve?q=${encodeURIComponent(f.cityQ)}`)).json();
    if (j.ok && j.confidence === "city" && j.lat != null) {
      const g = { city: j.city, state: j.state ?? "", countryCode: j.countryCode, lat: j.lat, lon: j.lon };
      setGeo(g); setGeoMsg(`Using ${j.city}${j.state ? ", " + j.state : ""}, ${j.countryCode}`);
      return g;
    }
    setGeoMsg("Couldn't find that place. Try the nearest big city.");
    return null;
  }
  function next() {
    setErr("");
    if (step === 0 && (!f.startupName.trim() || !f.oneLiner.trim())) return setErr("Add your startup name and a one-line description.");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }
  async function save() {
    setErr("");
    if (!f.startupName.trim() || !f.oneLiner.trim()) { setStep(0); return setErr("Add your startup name and a one-line description."); }
    setSaving(true);
    // The city is looked up for you if you did not press Find.
    const home = geo && geo.city.toLowerCase() === f.cityQ.trim().toLowerCase() ? geo : await resolve();
    if (!home) { setSaving(false); return setErr("Pick your home city: type it and press Find."); }
    const tags = f.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    const p: FounderProfile = { id: "me", startupName: f.startupName.trim(), oneLiner: f.oneLiner.trim(), productDescription: f.productDescription.trim(), sectorTags: tags, stage: f.stage, isStudentFounder: f.student, home, goalPreset: f.goal, acceptOnline: f.online, monthlyEventHours: f.hours, icpText: f.icp.trim(), manualMinutesPerWeek: Math.max(0, Math.round(f.manual)) || undefined };
    const db = getDB();
    await db.profile.put(p);
    if (!(await db.rubric.get("current"))) await db.rubric.put({ ...DEFAULT_RUBRIC, id: "current" });
    void rubricFromProfile(db, p).catch(() => {});
    router.push("/");
  }
  const row = (label: string, el: React.ReactNode, hint?: string) => (
    <label className="block">
      <span className="mb-1.5 block text-[14px] font-medium text-ink">{label}</span>
      {el}
      {hint && <span className="mt-1.5 block text-[12.5px] text-ink-soft">{hint}</span>}
    </label>
  );
  return (
    <div className="mx-auto max-w-xl">
      <H1 sub="Three short steps, about a minute. Used only in this browser: Vigie needs it to rank things for you.">Your startup</H1>
      <ol className="mb-5 grid grid-cols-3 gap-3" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= step ? "bg-brass-bright" : "bg-ink/[0.1]"}`} />
            <span className={`mt-2 block text-[12.5px] ${i === step ? "font-medium text-ink" : "text-ink-soft"}`}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>
      <Card>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (step < STEPS.length - 1) next(); else void save(); }}>
          {step === 0 && <>
            {row("Startup name", <input autoFocus className={input} value={f.startupName} onChange={(e) => setF({ ...f, startupName: e.target.value })} placeholder="e.g. CodePilot Labs" />)}
            {row("What it does, for whom", <input className={input} value={f.oneLiner} onChange={(e) => setF({ ...f, oneLiner: e.target.value })} placeholder="e.g. AI code review for small engineering teams" />)}
            {row("Sector tags", <input className={input} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="ai, devtools, saas" />, "Comma-separated. They help rank events.")}
          </>}
          {step === 1 && <>
            {row("Your ideal customer, in a sentence", <textarea autoFocus className={input} rows={3} value={f.icp} onChange={(e) => setF({ ...f, icp: e.target.value })} placeholder="e.g. Seed-stage software teams of 5 to 50 engineers with no dedicated QA" />, "Vigie matches it against companies that are hiring right now.")}
            <div><p className="mb-2 text-[14px] font-medium text-ink">Main goal right now</p><Chips label="Main goal right now" value={f.goal} options={GOALS} onChange={(goal) => setF({ ...f, goal })} /></div>
            <div><p className="mb-2 text-[14px] font-medium text-ink">Stage</p><Chips label="Stage" value={f.stage} options={STAGES} onChange={(stage) => setF({ ...f, stage })} /></div>
          </>}
          {step === 2 && <>
            {row("Home city", <div className="flex gap-2"><input autoFocus className={input} value={f.cityQ} onChange={(e) => { setF({ ...f, cityQ: e.target.value }); setGeoMsg(""); }} placeholder="e.g. Bengaluru" /><Btn type="button" onClick={() => void resolve()}>Find</Btn></div>, geoMsg || "For distances to in-person events.")}
            <div className="grid gap-5 sm:grid-cols-2">
              {row("Event hours a month", <input type="number" min={0} max={200} className={input} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} />, "Your budget for events.")}
              {row("Minutes a week today", <input type="number" min={0} max={2000} className={input} value={f.manual} onChange={(e) => setF({ ...f, manual: Number(e.target.value) })} />, "Checking rivals, events and customers by hand. Your estimate; Vigie measures its own side.")}
            </div>
            <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" className="h-4 w-4" checked={f.online} onChange={(e) => setF({ ...f, online: e.target.checked })} /> Online events are fine</label>
            <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" className="h-4 w-4" checked={f.student} onChange={(e) => setF({ ...f, student: e.target.checked })} /> I&apos;m a current student (some programs require it)</label>
          </>}
          {err && <p role="alert" className="text-[14px] text-coral">{err}</p>}
          <div className="flex items-center gap-3 pt-1">
            {step > 0 && <Btn type="button" variant="ghost" onClick={() => { setErr(""); setStep(step - 1); }}>Back</Btn>}
            {step < STEPS.length - 1
              ? <Btn type="submit" variant="primary" className="ml-auto !px-6 !py-2.5">Next</Btn>
              : <Btn type="submit" variant="primary" className="ml-auto !px-6 !py-2.5" disabled={saving}>{saving ? "Saving…" : "Save and open my brief"}</Btn>}
          </div>
        </form>
      </Card>
      <p className="mt-5 text-center text-[13.5px] text-ink-soft">Just looking? <Link href="/demo" className="text-ink underline underline-offset-4">Open the demo workspace</Link> instead.</p>
    </div>
  );
}
