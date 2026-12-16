"use client";
import { callLLM } from "@/lib/llm/client";
import { claimTrace } from "@/lib/engine/verify";
import type { OpenerOut } from "@/lib/llm/schemas";
import type { Account, OpenerDraft } from "@/lib/types";

/** Draft a short opener. Each sentence is checked against the founder's one-liner and the account's own quoted snippets; unsupported sentences are flagged. Vigie never sends it. */
export async function draftOpener(a: Account, oneLiner: string): Promise<OpenerDraft> {
  const evidence = a.matches.map((m) => m.snippet).slice(0, 5);
  if (!evidence.length) return { sentences: [] };
  const res = await callLLM<OpenerOut>("opener", "cheap", { oneLiner, company: a.company, evidence });
  return { sentences: res.data.sentences.map((s) => ({ text: s.text, evidence: s.evidenceIds.map((i) => evidence[i]).filter(Boolean), supported: claimTrace(s.text, evidence, oneLiner) })) };
}
