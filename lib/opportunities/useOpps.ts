"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { rankOpportunities, pickNeedsYou } from "./rank";
import { estimateHours } from "./budget";
import { lumaSlugFor } from "./nearby";
import type { FounderProfile, Opportunity } from "@/lib/types";
import { saveDecision, addRejection } from "@/lib/store";

/** The listings for a founder's home: the nearest Luma city page, or with none near, the other listings only. */
export const oppsUrl = (home: FounderProfile["home"]) => {
  const slug = lumaSlugFor(home);
  return `/api/opportunities?${slug ? `lumaCity=${encodeURIComponent(slug)}` : "connectors=devpost,devfolio,unstop"}`;
};

export function useOpportunities(profile: FounderProfile | null | undefined) {
  const [raw, setRaw] = useState<Opportunity[] | null>(null);
  const [warnings, setWarnings] = useState<{ connector: string; message: string; cachedAt: string | null }[]>([]);
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (!profile) return;
    let off = false;
    fetch(oppsUrl(profile.home)).then((r) => r.json()).then((j) => {
      if (off) return;
      setRaw(j.items ?? []); setWarnings(j.warnings ?? []);
    }).catch((e) => !off && setError(String(e)));
    return () => { off = true; };
  }, [profile]);
  const decisions = useLiveQuery(() => getDB().decisions.where("lens").equals("opportunities").toArray(), [], []);
  const decided = new Map<string, string>();
  for (const d of decisions ?? []) decided.set(d.itemId, d.choice);
  const ranked = raw && profile ? rankOpportunities(raw.filter((o) => o.status !== "rule_rejected"), profile).map((o) => ({ ...o, estHours: estimateHours({ ...o, score: rankOpportunities([o], profile)[0].score }) })) : null;
  const needsYou = ranked && profile ? pickNeedsYou(ranked, new Set(decided.keys())) : [];
  return { ranked, needsYou, decided, warnings, error, loading: raw === null && !error };
}

export async function decideOpportunity(o: Opportunity, choice: "go" | "skip" | "maybe", reason?: string) {
  const db = getDB();
  await db.opportunities.put({ ...o, status: "decided" });
  await saveDecision({ lens: "opportunities", itemId: o.id, choice, reason });
  if (choice === "skip") await addRejection("opportunities", o.id, "rule", reason ?? "you skipped it").catch(() => {});
}
