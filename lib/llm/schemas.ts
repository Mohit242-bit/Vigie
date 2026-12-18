import { z } from "zod";

// Lenient string: truncate instead of failing on length (models often overshoot word limits).
const cap = (n: number) => z.string().transform((s) => s.slice(0, n));

export const CATEGORIES = ["pricing", "packaging", "feature", "positioning", "hiring", "partnership", "legal", "other"] as const;
export const TRIPWIRE_TYPES = ["price_change", "plan_change", "job_signal", "keyword", "page_revert", "manual"] as const;
export const OPP_KINDS = ["hackathon", "pitch_competition", "demo_day", "accelerator", "grant", "conference", "meetup", "competition", "other"] as const;

export type Task = "triage" | "analyze" | "icpRubric" | "accountExtract" | "opener" | "oppExtract" | "rivalSuggest" | "siteKnown";
export type Tier = "cheap" | "deep";

// ---------- inputs ----------
export const TriageInput = z.object({
  founder: z.object({ startupName: z.string(), oneLiner: z.string(), sectorTags: z.array(z.string()), rivalNames: z.array(z.string()) }),
  examples: z.array(z.object({ choice: z.string(), rival: z.string(), sourceType: z.string(), text: z.string() })).max(5).optional(),
  changes: z.array(z.object({
    alias: z.string().regex(/^C\d+$/), rival: z.string(), sourceType: z.string(), signals: z.string(),
    before: z.string(), after: z.string(), prescore: z.number(), categoryHint: z.enum(CATEGORIES),
  })).min(1).max(20),
});
export const AnalyzeInput = z.object({
  founder: z.object({ startupName: z.string(), oneLiner: z.string(), icpText: z.string() }),
  rival: z.string(), sourceType: z.string(), fromAt: z.string(), toAt: z.string(),
  signals: z.string(), recent: z.array(z.string()).max(5), librarySuggestions: z.array(z.string()).max(8),
  before: z.string(), after: z.string(),
  libraryKey: z.string(), icpTerms: z.string(), addedLines: z.array(z.string()).max(10),
  evidenceCandidates: z.array(z.string()).max(10),
});
export const IcpRubricInput = z.object({ productDescription: z.string(), icpText: z.string() });
export const AccountExtractInput = z.object({
  oneLiner: z.string(),
  posts: z.array(z.object({ alias: z.string().regex(/^A\d+$/), company: z.string(), text: z.string() })).min(1).max(8),
});
export const OpenerInput = z.object({ oneLiner: z.string(), company: z.string(), evidence: z.array(z.string()).min(1).max(5) });
export const OppExtractInput = z.object({ host: z.string(), fetchedAt: z.string(), today: z.string(), text: z.string() });
export const RivalSuggestInput = z.object({
  startupName: z.string().max(120), domain: z.string().max(200), oneLiner: z.string().max(400),
  productDescription: z.string().max(600), sectorTags: z.array(z.string().max(40)).max(8), icpText: z.string().max(400),
});

export const SiteKnownInput = z.object({ domain: z.string().max(200) });

export const INPUT_SCHEMAS = {
  triage: TriageInput, analyze: AnalyzeInput, icpRubric: IcpRubricInput,
  accountExtract: AccountExtractInput, opener: OpenerInput, oppExtract: OppExtractInput, rivalSuggest: RivalSuggestInput, siteKnown: SiteKnownInput,
} as const;

// ---------- outputs ----------
/** Rivals named by the model. Every website is checked live (lib/start/rivalMatch.ts) before the founder sees it. */
export const RivalSuggestOutput = z.object({
  rivals: z.array(z.object({ name: cap(60), website: cap(200), overlap: cap(160) })).max(8),
});
/** What the model knows about a company whose homepage turned Vigie away. Shown as the AI's, for the founder to check. */
export const SiteKnownOutput = z.object({
  known: z.boolean(), startupName: cap(80).optional(), oneLiner: cap(300).optional(),
  sectorTags: z.array(cap(30)).max(5).optional(), icpText: cap(240).optional(),
});
export const TriageOutput = z.object({
  results: z.array(z.object({
    id: z.string().regex(/^C\d+$/),
    decision: z.enum(["surface", "ignore"]),
    category: z.enum(CATEGORIES),
    reason: cap(160),
    confidence: z.number().min(0).max(1),
  })),
});

export const TripwireSpec = z.object({
  type: z.enum(TRIPWIRE_TYPES),
  params: z.record(z.string(), z.union([z.string(), z.number()])),
  windowDays: z.number().int().min(7).max(120),
  description: cap(200),
});
export const AnalyzeOutput = z.object({
  summary: cap(400),
  evidence: z.array(z.object({ quote: z.string(), side: z.enum(["before", "after"]) })).max(3),
  hypotheses: z.array(z.object({
    label: cap(80), explanation: cap(400), tripwires: z.array(TripwireSpec).min(1).max(2),
  })).min(2).max(3),
  implications: z.array(cap(300)).max(3),
  questionsForFounder: z.array(cap(300)).max(2),
  insufficientEvidence: z.boolean(),
});

export const IcpRubricOutput = z.object({
  attributes: z.array(z.object({
    key: z.string().regex(/^[a-z0-9_]+$/), label: cap(40),
    keywords: z.array(z.string().min(2)).min(1).max(10), weight: z.number().min(1).max(5),
    kind: z.enum(["positive", "disqualifier"]),
  })).min(2).max(11),
  clarifyingQuestions: z.array(cap(300)).max(2),
});

export const AccountExtractOutput = z.object({
  accounts: z.array(z.object({
    id: z.string().regex(/^A\d+$/), oneLiner: cap(200), problemSnippets: z.array(z.string()).max(3), insufficientEvidence: z.boolean(),
  })),
});

export const OpenerOutput = z.object({
  sentences: z.array(z.object({ text: cap(300), evidenceIds: z.array(z.number().int()) })).min(1).max(2),
});

export const OppExtractOutput = z.object({
  opportunities: z.array(z.object({
    title: z.string().min(3), kind: z.enum(OPP_KINDS),
    organizer: z.string().nullable(), startDate: z.string().nullable(), endDate: z.string().nullable(), deadline: z.string().nullable(),
    mode: z.enum(["online", "in_person", "hybrid", "unknown"]),
    city: z.string().nullable(), region: z.string().nullable(), country: z.string().nullable(),
    cost: z.string().nullable(), prize: z.string().nullable(), eligibility: z.string().nullable(), quote: z.string(),
  })).max(40),
  insufficientEvidence: z.boolean(),
});

export const OUTPUT_SCHEMAS = {
  triage: TriageOutput, analyze: AnalyzeOutput, icpRubric: IcpRubricOutput,
  accountExtract: AccountExtractOutput, opener: OpenerOutput, oppExtract: OppExtractOutput, rivalSuggest: RivalSuggestOutput, siteKnown: SiteKnownOutput,
} as const;

export type TriageIn = z.infer<typeof TriageInput>;
export type AnalyzeIn = z.infer<typeof AnalyzeInput>;
export type IcpRubricIn = z.infer<typeof IcpRubricInput>;
export type AccountExtractIn = z.infer<typeof AccountExtractInput>;
export type OpenerIn = z.infer<typeof OpenerInput>;
export type OppExtractIn = z.infer<typeof OppExtractInput>;
export type TriageOut = z.infer<typeof TriageOutput>;
export type AnalyzeOut = z.infer<typeof AnalyzeOutput>;
export type IcpRubricOut = z.infer<typeof IcpRubricOutput>;
export type AccountExtractOut = z.infer<typeof AccountExtractOutput>;
export type OpenerOut = z.infer<typeof OpenerOutput>;
export type OppExtractOut = z.infer<typeof OppExtractOutput>;
export type RivalSuggestIn = z.infer<typeof RivalSuggestInput>;
export type RivalSuggestOut = z.infer<typeof RivalSuggestOutput>;
export type SiteKnownIn = z.infer<typeof SiteKnownInput>;
export type SiteKnownOut = z.infer<typeof SiteKnownOutput>;
export type TripwireSpecT = z.infer<typeof TripwireSpec>;
