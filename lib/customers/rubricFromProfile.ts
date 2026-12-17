"use client";
// The Customers checklist, built from the founder's own words: one cheap AI call (the rules fallback when there is none).
import { callLLM } from "@/lib/llm/client";
import type { IcpRubricOut } from "@/lib/llm/schemas";
import type { VigieDB } from "@/lib/db";
import type { FounderProfile, Rubric } from "@/lib/types";

/** A checklist from the model's answer: unique keys, positive attributes first, at most eleven. */
export function rubricFrom(out: IcpRubricOut, at: string): Rubric {
  const seen = new Set<string>();
  const attributes = out.attributes
    .filter((a) => !seen.has(a.key) && seen.add(a.key))
    .map((a) => ({ ...a, keywords: [...new Set(a.keywords.map((k) => k.toLowerCase().trim()).filter((k) => k.length >= 2))] }))
    .filter((a) => a.keywords.length > 0)
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "positive" ? -1 : 1))
    .slice(0, 11);
  return { attributes, updatedAt: at, version: 1 };
}

/**
 * Replace the checklist with one built from this profile. A checklist the founder has tuned
 * (version above 1, after a suggestion was applied) is never overwritten.
 */
export async function rubricFromProfile(db: VigieDB, p: Pick<FounderProfile, "productDescription" | "oneLiner" | "icpText">): Promise<boolean> {
  const cur = await db.rubric.get("current");
  if (cur && cur.version > 1) return false;
  const res = await callLLM<IcpRubricOut>("icpRubric", "cheap", { productDescription: p.productDescription || p.oneLiner, icpText: p.icpText || p.oneLiner });
  if (!res.data?.attributes?.length) return false;
  const r = rubricFrom(res.data, new Date().toISOString());
  if (r.attributes.filter((a) => a.kind === "positive").length < 2) return false;
  await db.rubric.put({ ...r, id: "current" });
  return true;
}
