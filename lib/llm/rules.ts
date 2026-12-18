// Rules-only fallbacks (roadmap §5.7.6): every task must produce schema-valid output with zero AI.
import type { Task, TriageIn, TriageOut, AnalyzeIn, AnalyzeOut, IcpRubricIn, IcpRubricOut, AccountExtractIn, AccountExtractOut, OpenerIn, OpenerOut, OppExtractOut, RivalSuggestOut, SiteKnownOut } from "./schemas";
import { libraryHypotheses } from "@/lib/rivals/hypothesisLibrary";

export function rulesTriage(i: TriageIn): TriageOut {
  return {
    results: i.changes.map((c) => {
      const surface = c.prescore >= 5;
      return {
        id: c.alias, decision: surface ? "surface" : "ignore", category: c.categoryHint,
        reason: surface ? `importance score ${c.prescore} (rules-only)` : "low importance score (rules-only)", confidence: 0.5,
      };
    }),
  };
}

export function rulesAnalyze(i: AnalyzeIn): AnalyzeOut {
  const added = [...i.evidenceCandidates, ...i.addedLines].filter((l) => l.length >= 12);
  const summary = i.signals && i.signals !== "none" ? i.signals.slice(0, 300) : (added[0] ?? i.after).slice(0, 160) || "A change was detected.";
  const lib = libraryHypotheses(i.libraryKey, i.icpTerms).slice(0, 3);
  return {
    summary,
    evidence: added.slice(0, 2).map((q) => ({ quote: q.slice(0, 300), side: "after" as const })),
    hypotheses: lib,
    implications: [],
    questionsForFounder: [],
    insufficientEvidence: false,
  };
}

const STOP = new Set("with that have from and the for use uses ship weekly software companies company team teams dedicated into over under their they them also more than very which should would could about".split(" "));
const GROUPS: { key: string; label: string; vocab: string[] }[] = [
  { key: "industry", label: "Target industry", vocab: ["fintech", "healthtech", "edtech", "saas", "devtools", "ecommerce", "e-commerce", "ai", "security", "data", "marketplace", "logistics", "climate"] },
  { key: "roles", label: "Roles hired", vocab: ["engineer", "engineering", "developer", "devops", "sre", "qa", "product", "designer", "sales"] },
  { key: "stack", label: "Tech stack", vocab: ["github", "gitlab", "aws", "kubernetes", "react", "python", "typescript", "node", "golang", "rust", "java", "postgres", "docker"] },
  { key: "stage", label: "Company stage", vocab: ["seed", "series a", "startup", "early-stage", "small team"] },
];

export function rulesIcpRubric(i: IcpRubricIn): IcpRubricOut {
  const text = (i.icpText + " " + i.productDescription).toLowerCase();
  const attributes: IcpRubricOut["attributes"] = [];
  for (const g of GROUPS) {
    const hit = g.vocab.filter((v) => new RegExp(`(^|[^a-z])${v.replace(/[-]/g, "[- ]?")}($|[^a-z])`).test(text));
    if (hit.length) attributes.push({ key: g.key, label: g.label, keywords: hit, weight: 3, kind: "positive" });
  }
  if (attributes.length < 3) {
    const freq = new Map<string, number>();
    for (const w of text.match(/[a-z][a-z-]{3,}/g) ?? []) if (!STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([w]) => w);
    if (top.length) attributes.push({ key: "keywords", label: "Keywords from your ICP", keywords: top, weight: 3, kind: "positive" });
  }
  while (attributes.length < 2) attributes.push({ key: `generic_${attributes.length}`, label: "Early-stage company", keywords: ["startup", "early-stage", "seed", "small team"], weight: 2, kind: "positive" });
  return { attributes, clarifyingQuestions: [] };
}

export function rulesAccountExtract(i: AccountExtractIn): AccountExtractOut {
  return { accounts: i.posts.map((p) => ({ id: p.alias, oneLiner: p.company, problemSnippets: [], insufficientEvidence: true })) };
}

export function rulesOpener(i: OpenerIn): OpenerOut {
  const ev = i.evidence[0].slice(0, 80);
  return { sentences: [{ text: `Saw that ${i.company} is hiring (${ev}). We help teams like yours: ${i.oneLiner}`.slice(0, 300), evidenceIds: [1] }] };
}

export function rulesOppExtract(): OppExtractOut {
  return { opportunities: [], insufficientEvidence: true };
}

/** Rules cannot know a startup's rivals: none suggested, and the founder types them (or tries the example pair). */
export function rulesRivalSuggest(): RivalSuggestOut {
  return { rivals: [] };
}

/** Rules know nothing about a company they cannot read: the founder fills in the profile. */
export function rulesSiteKnown(): SiteKnownOut {
  return { known: false };
}

export function rulesFor(task: Task, input: unknown): unknown {
  switch (task) {
    case "triage": return rulesTriage(input as TriageIn);
    case "analyze": return rulesAnalyze(input as AnalyzeIn);
    case "icpRubric": return rulesIcpRubric(input as IcpRubricIn);
    case "accountExtract": return rulesAccountExtract(input as AccountExtractIn);
    case "opener": return rulesOpener(input as OpenerIn);
    case "oppExtract": return rulesOppExtract();
    case "rivalSuggest": return rulesRivalSuggest();
    case "siteKnown": return rulesSiteKnown();
  }
}
