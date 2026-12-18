"use client";
// The Customers checklist, built from the founder's own words: one cheap AI call (the rules fallback when there is none).
import { callLLM } from "@/lib/llm/client";
import { rulesIcpRubric } from "@/lib/llm/rules";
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
 * The model's checklist plus the generic keyword groups from the rules checklist (industry, roles, stack, stage) that the model
 * did not cover, at a lower weight. Small models pick different keywords from one run to the next; the union keeps the result
 * from depending on one lucky answer. The model's own attributes always win.
 */
export function unionRubric(ai: Rubric, ruleOut: IcpRubricOut): Rubric {
  const have = new Set(ai.attributes.map((a) => a.key));
  const extra = ruleOut.attributes.filter((a) => ["industry", "roles", "stack", "stage"].includes(a.key) && !have.has(a.key)).map((a) => ({ ...a, weight: Math.min(a.weight, 2) }));
  return { ...ai, attributes: [...ai.attributes, ...extra].slice(0, 11) };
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
  const input = { productDescription: p.productDescription || p.oneLiner, icpText: p.icpText || p.oneLiner };
  const r = unionRubric(rubricFrom(res.data, new Date().toISOString()), rulesIcpRubric(input));
  if (r.attributes.filter((a) => a.kind === "positive").length < 2) return false;
  await db.rubric.put({ ...r, id: "current" });
  return true;
}
