"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { activeWorkspace, getDB, setWorkspace } from "@/lib/db";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { newId } from "@/lib/ids";
import { cleanDomain } from "@/lib/api";
import { runRivalsScan } from "@/lib/run/scan";
import { rubricFromProfile } from "@/lib/customers/rubricFromProfile";
import { oppsUrl } from "@/lib/opportunities/useOpps";
import { callLLM } from "@/lib/llm/client";
import type { RivalSuggestOut, SiteKnownOut } from "@/lib/llm/schemas";
import { Btn, Card } from "@/components/ui/bits";
import type { FounderProfile, SourceType } from "@/lib/types";

type Step = "site" | "you" | "rivals" | "scan";
interface Disc { ok: boolean; domain: string; found: { type: SourceType; url: string }[]; ats: { kind: "greenhouse" | "lever" | "ashby"; slug: string; count: number }[]; error?: string }
interface Row { domain: string; state: "finding" | "found" | "none" | "error" | "known"; pages?: string }
interface Sugg { name: string; domain: string; overlap: string; title: string }
interface IpGeo { city: string; region: string; countryCode: string; lat?: number; lon?: number }
interface YouFields { startupName: string; oneLiner: string; productDescription: string; tags: string; icp: string }

const STEPS = ["You", "Your rivals", "First scan"] as const;
const field = "w-full rounded-xl border border-ink/[0.13] bg-white px-3.5 py-2.5 text-[15px] text-ink placeholder:text-ink-soft/70 focus:border-brass-bright/60 focus:outline-none";
/** "app.ipaidthat.io" → "Ipaidthat", "acme.co.uk" → "Acme": the registered name, not a subdomain. */
const nameFromDomain = (d: string) => {
  const p = d.replace(/^www\./, "").split(".");
  const l = p.length > 2 ? p[p.length - (/^(co|com|org|net|gov|ac)$/.test(p[p.length - 2]) ? 3 : 2)] : p[0];
  return l.charAt(0).toUpperCase() + l.slice(1);
};
const ERR: Record<string, string> = { blocked_robots: "the site asks robots not to read it", private_address: "that address is not public", timeout: "it took too long to answer", too_large: "the page is too large" };
const why = (e?: string) => (e && ERR[e]) ?? (e?.startsWith("http_") ? `it answered ${e.slice(5)}` : "it could not be read");

/** Domain endings to try when a suggested rival's domain fails: the founder's own country ending, French if they write French. */
function tldHints(domain: string, countryCode: string | undefined, text: string): string[] {
  const out: string[] = [];
  const tld = domain.split(".").pop() ?? "";
  if (/^[a-z]{2}$/.test(tld) && !["io", "ai", "co", "so", "me", "tv", "gg", "ly", "sh", "to"].includes(tld)) out.push(tld);
  if ((text.match(/\b(pour|les|des|votre|vos|avec|une|du|et)\b/gi)?.length ?? 0) >= 2) out.push("fr");
  if (countryCode && /^[A-Z]{2}$/.test(countryCode)) out.push(countryCode === "GB" ? "co.uk" : countryCode.toLowerCase());
  return [...new Set(out)].slice(0, 3);
}

/** The city in the browser's time zone ("Europe/Paris" → "Paris"): a first guess the founder can change. */
function cityFromTimeZone(): string {
  try {
    const c = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ") ?? "";
    return ({ Calcutta: "Kolkata", Saigon: "Ho Chi Minh City", Kiev: "Kyiv", UTC: "" } as Record<string, string>)[c] ?? c;
  } catch { return ""; }
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const Big = ({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button {...p} className={`group inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-lamp px-6 text-[15px] font-semibold text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_14px_32px_-14px_rgba(242,165,65,0.75)] transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-lamp-2 disabled:cursor-wait disabled:opacity-70 ${p.className ?? ""}`}>{children}</button>
);

/** The front door for a real founder: your site, your rivals, then a first scan that already shows something real. */
export function QuickStart() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("site");
  const [site, setSite] = useState("");
  const [f, setF] = useState({ startupName: "", oneLiner: "", productDescription: "", tags: "", icp: "", city: "", online: true });
  const [rivals, setRivals] = useState(["", "", ""]);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  // Set when the founder's site turned Vigie away and the AI filled in the profile from what it knows: said plainly above the fields.
  const [note, setNote] = useState("");
  const [known, setKnown] = useState(false);
  const [sugg, setSugg] = useState<Sugg[] | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const suggestKey = useRef("");
  const ipGeo = useRef<IpGeo | null>(null);
  const [cityFrom, setCityFrom] = useState<"tz" | "ip">("tz");

  useEffect(() => {
    // A real scan belongs in the founder's own workspace, never in the demo's.
    if (activeWorkspace() === "demo") { setWorkspace("live"); window.location.reload(); return; }
    const q = new URLSearchParams(window.location.search).get("site");
    void getDB().profile.get("me").then((p) => {
      if (p) {
        setF({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: p.sectorTags.join(", "), icp: p.icpText, city: p.home.city, online: p.acceptOnline });
        setKnown(true);
        if (p.website) setSite(p.website);
      } else {
        const tz = cityFromTimeZone();
        setF((x) => ({ ...x, city: tz }));
        // A closer first guess from the connection (our host adds the city to each request); the founder can change it.
        void fetch("/api/geo/here").then((r) => r.json()).then((g: IpGeo & { ok: boolean }) => {
          if (!g.ok || !g.city) return;
          ipGeo.current = g;
          setF((x) => (x.city === tz ? { ...x, city: g.city } : x));
          setCityFrom("ip");
        }).catch(() => {});
      }
      if (q) { setSite(q); void readSite(q); }
      else if (p) {
        setStep("rivals");
        void suggestRivals({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: p.sectorTags.join(", "), icp: p.icpText }, p.website ?? "");
      }
    });
    // Once, on arrival: the saved profile and ?site= decide where the founder starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Asks the AI who the startup competes with, then has every website checked (it must answer and name that company)
   * before anything is shown. Fills the empty rival boxes; the founder changes any before the scan.
   */
  async function suggestRivals(y: YouFields, domain: string) {
    const key = JSON.stringify([y.startupName.trim(), y.oneLiner.trim(), y.tags.trim()]);
    if (!y.startupName.trim() || !y.oneLiner.trim() || suggestKey.current === key) return;
    suggestKey.current = key;
    setSuggesting(true);
    try {
      const r = await callLLM<RivalSuggestOut>("rivalSuggest", "deep", {
        startupName: y.startupName.trim().slice(0, 120), domain: domain.slice(0, 200), oneLiner: y.oneLiner.trim().slice(0, 400),
        productDescription: (y.productDescription || y.oneLiner).trim().slice(0, 600),
        sectorTags: y.tags.split(",").map((t) => t.trim().toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 8),
        icpText: (y.icp || y.oneLiner).trim().slice(0, 400),
      });
      if (suggestKey.current !== key) return;
      const named = r.usedRules ? [] : r.data.rivals.filter((x) => x.name.trim() && x.website.trim()).slice(0, 6);
      if (!named.length) { setSugg([]); return; }
      const j = await (await fetch("/api/check-sites", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ own: domain || undefined, tlds: tldHints(domain, ipGeo.current?.countryCode, `${y.oneLiner} ${y.productDescription}`), context: `${y.oneLiner} ${y.tags}`.slice(0, 600), sites: named }),
      })).json();
      if (suggestKey.current !== key) return;
      const tracked = new Set((await getDB().rivals.toArray()).map((x) => x.domain));
      const ok: Sugg[] = ((j.sites ?? []) as (Sugg & { ok: boolean })[]).filter((s) => s.ok && !tracked.has(s.domain)).map(({ name, domain: d, overlap, title }) => ({ name, domain: d, overlap, title }));
      setSugg(ok);
      setRivals((cur) => (cur.every((x) => !x.trim()) && ok.length ? [0, 1, 2].map((i) => ok[i]?.domain ?? "") : cur));
    } catch { if (suggestKey.current === key) setSugg([]); }
    finally { if (suggestKey.current === key) setSuggesting(false); }
  }

  async function readSite(raw: string) {
    const d = cleanDomain(raw);
    if (!d) return setErr("That doesn't look like a website. Try yourstartup.com");
    setErr(""); setNote(""); setBusy(true);
    try {
      const j = await (await fetch("/api/site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: d }) })).json();
      if (j.ok) {
        setF((x) => ({ ...x, startupName: j.profile.startupName, oneLiner: j.profile.oneLiner, productDescription: j.profile.productDescription, tags: j.profile.sectorTags.join(", "), icp: j.profile.icpText }));
        // Who they compete with, worked out while they check their profile.
        void suggestRivals({ startupName: j.profile.startupName, oneLiner: j.profile.oneLiner, productDescription: j.profile.productDescription, tags: j.profile.sectorTags.join(", "), icp: j.profile.icpText }, d);
      } else {
        setF((x) => ({ ...x, startupName: nameFromDomain(d), oneLiner: "", productDescription: "", icp: "" }));
        // A site that turns automated readers away (Cloudflare's "Just a moment…" answers 403): Vigie does not get around it.
        // It asks what the AI already knows about the company, says so, and the founder checks every field.
        const k = await callLLM<SiteKnownOut>("siteKnown", "deep", { domain: d }).catch(() => null);
        const kd = k && !k.usedRules ? k.data : null;
        if (kd?.known && kd.oneLiner) {
          const y = { startupName: kd.startupName || nameFromDomain(d), oneLiner: kd.oneLiner, productDescription: kd.oneLiner, tags: (kd.sectorTags ?? []).join(", "), icp: kd.icpText ?? "" };
          setF((x) => ({ ...x, ...y }));
          setNote(`${d} turns automated readers away (${why(j.error)}), so the AI filled this in from what it knows about the company. Check every field.`);
          void suggestRivals(y, d);
        } else setErr(`Couldn't read ${d}: ${why(j.error)}. Fill in the rest below.`);
      }
    } catch { setErr("Network error. Fill it in below instead."); }
    setBusy(false); setStep("you");
  }

  async function saveYou() {
    if (!f.startupName.trim() || !f.oneLiner.trim()) return setErr("Add your startup's name and a line on what it does.");
    if (!f.city.trim()) return setErr("Add your home city: Vigie uses it to rank in-person events.");
    setErr(""); setBusy(true);
    try {
      const g = ipGeo.current;
      const fromIp = g && g.lat != null && g.lon != null && g.city.toLowerCase() === f.city.trim().toLowerCase();
      const j = fromIp
        ? { ok: true, confidence: "city", city: g.city, state: g.region, countryCode: g.countryCode, lat: g.lat, lon: g.lon }
        : await (await fetch(`/api/geo/resolve?q=${encodeURIComponent(f.city.trim())}`)).json();
      if (!(j.ok && j.confidence === "city" && j.lat != null)) { setErr(`Couldn't place "${f.city}". Try the nearest big city.`); return; }
      const db = getDB();
      const prev = await db.profile.get("me");
      const p: FounderProfile = {
        id: "me", startupName: f.startupName.trim(), oneLiner: f.oneLiner.trim(), productDescription: (f.productDescription || f.oneLiner).trim(),
        sectorTags: f.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
        stage: prev?.stage ?? "pre-seed", isStudentFounder: prev?.isStudentFounder ?? false,
        home: { city: j.city, state: j.state ?? "", countryCode: j.countryCode, lat: j.lat, lon: j.lon },
        goalPreset: prev?.goalPreset ?? "find_customers", acceptOnline: f.online, monthlyEventHours: prev?.monthlyEventHours ?? 12,
        icpText: (f.icp || f.oneLiner).trim(), manualMinutesPerWeek: prev?.manualMinutesPerWeek ?? 150,
        website: cleanDomain(site) ?? prev?.website,
      };
      await db.profile.put(p);
      if (!(await db.rubric.get("current"))) await db.rubric.put({ ...DEFAULT_RUBRIC, id: "current" });
      // The Customers checklist from the founder's own words, built while they type their rivals.
      void rubricFromProfile(db, p).catch(() => {});
      void suggestRivals({ startupName: p.startupName, oneLiner: p.oneLiner, productDescription: p.productDescription, tags: f.tags, icp: f.icp }, p.website ?? "");
      // The two lists the Brief opens on, asked for now: by the end of the scan they come from the cache.
      void fetch(oppsUrl(p.home)).catch(() => {});
      void fetch("/api/customers/hn").catch(() => {});
      setKnown(true); setStep("rivals");
    } catch { setErr("Network error. Try again."); }
    finally { setBusy(false); }
  }

  async function scanMarket() {
    const domains = [...new Set(rivals.map((r) => cleanDomain(r)).filter((d): d is string => !!d))];
    if (!domains.length) return setErr("Add at least one rival's website, for example linear.app");
    const t0 = Date.now();
    const db = getDB();
    setErr(""); setStep("scan"); setStatus("Finding their pricing, changelog and careers pages…");
    const tracked = await db.rivals.toArray();
    setRows(domains.map((d) => ({ domain: d, state: tracked.some((r) => r.domain === d) ? "known" : "finding" })));
    const setRow = (d: string, r: Partial<Row>) => setRows((all) => all.map((x) => (x.domain === d ? { ...x, ...r } : x)));
    const found = await Promise.all(domains.map(async (d): Promise<Disc | null> => {
      if (tracked.some((r) => r.domain === d)) return null;
      try {
        const j: Disc = await (await fetch("/api/discover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domain: d }) })).json();
        if (!j.ok) { setRow(d, { state: "error", pages: why(j.error) }); return null; }
        const LABEL: Record<string, string> = { homepage: "home page", jobs: "careers page" };
        const pages: string[] = [...new Set(j.found.map((p) => p.type))].map((t) => LABEL[t] ?? t);
        for (const a of j.ats) pages.push(`${a.count} open roles`);
        setRow(d, pages.length ? { state: "found", pages: pages.join(", ") } : { state: "none", pages: "no readable pages: the site may need a full browser" });
        return j;
      } catch { setRow(d, { state: "error", pages: "network error" }); return null; }
    }));
    for (const j of found) {
      if (!j || (!j.found.length && !j.ats.length)) continue;
      const id = newId("rv");
      await db.rivals.add({ id, name: sugg?.find((x) => x.domain === j.domain)?.name ?? nameFromDomain(j.domain), domain: j.domain });
      for (const p of j.found) await db.sources.add({ id: newId("src"), rivalId: id, type: p.type, url: p.url, engine: "builtin", enabled: true, status: "ok" });
      for (const a of j.ats) await db.sources.add({ id: newId("src"), rivalId: id, type: "jobs", url: `https://${j.domain}/careers`, engine: "builtin", ats: { kind: a.kind, slug: a.slug }, enabled: true, status: "ok" });
    }
    if (!(await db.sources.count())) {
      setStatus(""); setStep("rivals");
      return setErr("Vigie couldn't read a page on those sites. Try another rival, or the site's own domain (not a link shortener).");
    }
    try {
      await runRivalsScan((p) => setStatus(`${p.step}${p.detail ? " · " + p.detail.replace(/^https?:\/\//, "") : ""}`));
      // Straight to the results: the Brief opens on the market today, then what needs a call.
      router.push(`/?first=${Math.round((Date.now() - t0) / 1000)}`);
      return;
    } catch (e) {
      setStep("rivals"); setErr(e instanceof Error ? e.message : "The scan failed. Try again in a minute.");
    }
    setStatus("");
  }

  const at = step === "site" || step === "you" ? 0 : step === "rivals" ? 1 : 2;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-soft">Your own market, live</p>
      <h1 className="font-display mt-3 text-[2.6rem] leading-[1.02] text-ink sm:text-[3.1rem]">Scan your market</h1>
      <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-ink-soft">
        Vigie reads your site, then your rivals&apos; public pages, and shows what they shipped and what they charge, with every quote checked on the page. Free, no sign-up. Results stay in this browser.
      </p>

      <ol className="mb-6 mt-7 grid grid-cols-3 gap-3" aria-label={`Step ${at + 1} of 3`}>
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full transition-colors duration-300 ${i <= at ? "bg-brass-bright" : "bg-ink/[0.1]"}`} />
            <span className={`mt-2 block text-[12.5px] ${i === at ? "font-medium text-ink" : "text-ink-soft"}`}>{i + 1}. {s}</span>
          </li>
        ))}
      </ol>

      {step === "site" && (
        <form onSubmit={(e) => { e.preventDefault(); void readSite(site); }} data-testid="start-site">
          <label htmlFor="start-site" className="mb-2 block text-[14px] font-medium text-ink">Your startup&apos;s website</label>
          <div className="flex flex-col gap-2 rounded-[22px] border border-ink/[0.14] bg-white p-2 shadow-[0_24px_60px_-30px_rgba(242,165,65,0.35)] focus-within:border-brass-bright/60 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center">
              <span className="pl-3 font-mono text-[14px] text-ink-soft" aria-hidden>https://</span>
              <input id="start-site" autoFocus inputMode="url" autoComplete="url" spellCheck={false} value={site} onChange={(e) => setSite(e.target.value)} placeholder="yourstartup.com"
                className="min-w-0 flex-1 bg-transparent px-1.5 py-3 text-[16px] text-ink placeholder:text-ink-soft/60 focus:outline-none" />
            </div>
            <Big type="submit" disabled={busy}>{busy ? "Reading your site…" : <>Read my site <Arrow /></>}</Big>
          </div>
          {err && <p role="alert" className="mt-3 text-[14px] text-coral">{err}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-ink-soft">
            <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setStep("you"); }}>No website yet? Describe it instead</button>
            <Link href="/demo" className="underline underline-offset-4 hover:text-ink">Just looking? Play the eight-week demo</Link>
          </div>
          <ul className="mt-8 grid gap-3 text-[13.5px] leading-relaxed text-ink-soft sm:grid-cols-3">
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">1. Your profile</span>Read from your homepage, with no AI call. You check every field.</li>
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">2. Your rivals</span>Suggested by the AI, each website checked. Vigie finds their pricing, changelog and careers pages.</li>
            <li className="rounded-2xl border border-ink/[0.08] p-4"><span className="mb-1 block font-medium text-ink">3. Your market today</span>What rivals shipped this month and charge, events near you, companies hiring that fit.</li>
          </ul>
        </form>
      )}

      {step === "you" && (
        <Card>
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void saveYou(); }} data-testid="start-you">
            <p className="text-[14px] text-ink-soft">{f.startupName ? <>{note ? "Here is what the AI knows about it." : "Here is what your site says."} <span className="text-ink">Fix anything that is off.</span></> : "Tell Vigie about your startup."}</p>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Startup name</span><input className={field} value={f.startupName} onChange={(e) => setF({ ...f, startupName: e.target.value })} placeholder="e.g. CodePilot Labs" /></label>
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Sector tags</span><input className={field} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="ai, devtools, saas" /></label>
            </div>
            <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">What it does, for whom</span><textarea rows={2} className={field} value={f.oneLiner} onChange={(e) => setF({ ...f, oneLiner: e.target.value })} placeholder="e.g. AI code review for small engineering teams" /></label>
            <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Your ideal customer</span><input className={field} value={f.icp} onChange={(e) => setF({ ...f, icp: e.target.value })} placeholder="e.g. Seed-stage software teams of 5 to 50 engineers" /><span className="mt-1.5 block text-[12.5px] text-ink-soft">Customers uses it to find companies hiring for the problem you solve. Leave it empty to use the line above.</span></label>
            <div className="grid gap-5 sm:grid-cols-[1fr_auto] sm:items-end">
              <label className="block"><span className="mb-1.5 block text-[14px] font-medium text-ink">Home city</span><input className={field} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="e.g. Paris" /><span className="mt-1.5 block text-[12.5px] text-ink-soft">{cityFrom === "ip" ? "Guessed from your connection" : "Guessed from your time zone"}. For events near you, like places to pitch.</span></label>
              <label className="mb-7 flex items-center gap-2.5 text-[14px] text-ink"><input type="checkbox" className="h-4 w-4" checked={f.online} onChange={(e) => setF({ ...f, online: e.target.checked })} /> Online events too</label>
            </div>
            {note && !err && <p className="text-[14px] text-brass-bright" data-testid="start-ai-filled">{note}</p>}
            {err && <p role="alert" className="text-[14px] text-coral">{err}</p>}
            <div className="flex items-center gap-3 pt-1">
              <Btn type="button" variant="ghost" onClick={() => { setErr(""); setNote(""); setStep("site"); }}>Back</Btn>
              <Big type="submit" disabled={busy} className="ml-auto">{busy ? "Saving…" : <>Next: your rivals <Arrow /></>}</Big>
            </div>
          </form>
        </Card>
      )}

      {step === "rivals" && (
        <Card>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void scanMarket(); }} data-testid="start-rivals">
            <div>
              <p className="text-[16px] font-medium text-ink">Who do you compete with?</p>
              <p className="mt-1 text-[14px] text-ink-soft">
                {sugg?.length ? "Suggested by the AI from your site, and each website checked: it answers and names that company. Change any." : "Up to three websites. Vigie looks for their pricing, changelog and careers pages and reads them now."}
              </p>
            </div>
            {suggesting && rivals.every((r) => !r.trim()) && (
              <p className="flex items-center gap-2.5 text-[13.5px] text-ink-soft" data-testid="start-suggesting"><span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-brass-bright" />Finding {f.startupName ? `${f.startupName}'s` : "your"} rivals and checking their websites…</p>
            )}
            {rivals.map((r, i) => {
              const s = sugg?.find((x) => x.domain === cleanDomain(r));
              return (
                <div key={i} className="flex items-start gap-3">
                  <span className="w-5 shrink-0 pt-3 text-right font-mono text-[12px] text-ink-soft">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <input className={field} value={r} inputMode="url" spellCheck={false} autoFocus={i === 0 && !sugg?.length} aria-label={`Rival ${i + 1} website`}
                      onChange={(e) => setRivals(rivals.map((x, k) => (k === i ? e.target.value : x)))} placeholder={["e.g. linear.app", "e.g. notion.com", "optional"][i]} />
                    {s && <p className="mt-1 px-1 text-[12.5px] leading-snug text-ink-soft" title={s.title ? `Their site: ${s.title}` : undefined}><span className="text-ink">{s.name}</span> · {s.overlap}</p>}
                  </div>
                </div>
              );
            })}
            {(() => {
              const spare = (sugg ?? []).filter((x) => !rivals.some((r) => cleanDomain(r) === x.domain)).slice(0, 3);
              if (!spare.length) return null;
              const put = (d: string) => { const i = rivals.findIndex((r) => !r.trim()); setRivals(rivals.map((x, k) => (k === (i >= 0 ? i : rivals.length - 1) ? d : x))); };
              return (
                <p className="flex flex-wrap items-center gap-2 pl-8 text-[13px] text-ink-soft">Also suggested:
                  {spare.map((x) => <button key={x.domain} type="button" onClick={() => put(x.domain)} className="rounded-full border border-ink/[0.14] px-2.5 py-1 text-ink transition-colors hover:border-ink/30" title={x.overlap}>+ {x.name}</button>)}
                </p>
              );
            })()}
            {!suggesting && rivals.every((r) => !r.trim()) && (
              <p className="text-[13px] text-ink-soft">Just trying it? <button type="button" data-testid="start-example" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setRivals(["linear.app", "notion.com", ""]); }}>Use Linear and Notion</button>: both date their changelogs, so the first scan has something to show.</p>
            )}
            {err && <p role="alert" className="text-[14px] text-coral">{err}</p>}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {known && <p className="text-[13px] text-ink-soft">For <span className="text-ink">{f.startupName}</span>. <button type="button" className="underline underline-offset-4 hover:text-ink" onClick={() => { setErr(""); setStep("you"); }}>Edit</button></p>}
              <Big type="submit" className="ml-auto">Scan my market <Arrow /></Big>
            </div>
          </form>
        </Card>
      )}

      {step === "scan" && (
        <Card aria-live="polite" data-testid="start-scan">
          <div className="flex items-center gap-3">
            <span className="relative grid h-9 w-9 place-items-center"><span className="absolute inset-0 animate-ping rounded-full bg-brass-bright/20" /><span className="h-2.5 w-2.5 rounded-full bg-brass-bright" /></span>
            <p className="text-[16px] font-medium text-ink">Scanning your market</p>
          </div>
          <ul className="mt-4 space-y-2.5">
            {rows.map((r) => (
              <li key={r.domain} className="flex items-start gap-3 text-[14px]">
                <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${r.state === "found" || r.state === "known" ? "bg-kelp" : r.state === "finding" ? "animate-pulse bg-brass-bright" : "bg-coral"}`} />
                <span className="min-w-0"><span className="font-medium text-ink">{r.domain}</span>{" "}
                  <span className="text-ink-soft">{r.state === "finding" ? "finding its pages…" : r.state === "known" ? "already watched" : r.pages}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-4 min-h-[1.25rem] text-[13px] text-ink-soft"><span className="scan-bar mr-2 inline-block h-1 w-16 overflow-hidden rounded-full bg-ink/10 align-middle" />{status}</p>
          <p className="mt-2 text-[12.5px] text-ink-soft">Real pages, read now: this takes 20 to 60 seconds. Your brief opens when it is done, with events near you and companies that fit.</p>
        </Card>
      )}

    </div>
  );
}
