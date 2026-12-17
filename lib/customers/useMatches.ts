"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";
import { DEFAULT_RUBRIC } from "@/lib/demo";
import { scoreAll, fits } from "./score";
import type { Account, Rubric } from "@/lib/types";

/** Companies in this month's Hacker News hiring thread that fit the founder's checklist, best first. */
export function useCustomerMatches() {
  const [raw, setRaw] = useState<Account[] | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState(false);
  const rubric = useLiveQuery(async () => (await getDB().rubric.get("current")) ?? { ...DEFAULT_RUBRIC, id: "current" as const }, [], undefined);
  useEffect(() => {
    let off = false;
    fetch("/api/customers/hn").then((r) => r.json()).then((j) => { if (off) return; setRaw(j.accounts ?? []); setTitle(j.title ?? ""); })
      .catch(() => { if (!off) setError(true); });
    return () => { off = true; };
  }, []);
  const matches = useMemo(() => (raw && rubric
    ? scoreAll(raw, rubric as Rubric).filter(fits).sort((x, y) => y.score - x.score || x.id.localeCompare(y.id))
    : null), [raw, rubric]);
  const label = (key: string) => (rubric as Rubric | undefined)?.attributes.find((a) => a.key === key)?.label ?? key;
  return { matches, read: raw?.length ?? 0, title, error, loading: !error && matches === null, label };
}
