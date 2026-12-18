// Shared types for Vigie. Keep every cross-module type here (roadmap §4.1).

export type Lens = "rivals" | "opportunities" | "customers";
export type ItemStatus = "new" | "rule_rejected" | "ai_rejected" | "surfaced" | "decided" | "overturned";

export interface FounderProfile {
  id: "me";
  startupName: string;
  oneLiner: string;
  productDescription: string;
  sectorTags: string[];
  stage: "idea" | "pre-seed" | "seed" | "series-a+";
  isStudentFounder: boolean;
  home: { city: string; state: string; countryCode: string; lat: number; lon: number };
  goalPreset: GoalPreset;
  acceptOnline: boolean;
  monthlyEventHours: number;
  icpText: string;
  /** The founder's own estimate of the weekly manual work Vigie replaces (rivals, events, leads), in minutes. */
  manualMinutesPerWeek?: number;
  /** Their own website, when they gave it on the start page. */
  website?: string;
}
export type GoalPreset = "raise_money" | "find_customers" | "learn_network" | "build_credibility";

// ---- rivals ----
export interface Rival { id: string; name: string; domain: string; notes?: string }
export type SourceType = "pricing" | "changelog" | "homepage" | "blog" | "jobs" | "custom";
export interface Source {
  id: string; rivalId: string; type: SourceType; url: string;
  engine: "builtin" | "changedetection" | "replay";
  ats?: { kind: "greenhouse" | "lever" | "ashby"; slug: string };
  cdUuid?: string;
  enabled: boolean;
  status: "ok" | "blocked_robots" | "fetch_error" | "invalid_snapshot" | "needs_browser";
  lastCheckedAt?: string;
}
export interface Snapshot { id: string; sourceId: string; fetchedAt: string; hash: string; lines: string[]; valid: boolean; invalidReason?: string }
export interface Hunk { before: string[]; after: string[]; contextBefore: string[]; contextAfter: string[] }
export interface PricePoint { plan: string; amount: number; currency: string; period: "month" | "year" | "one_time" | "unknown"; perSeat: boolean; rawLine: string }
export interface PriceChange { plan: string; from?: PricePoint; to?: PricePoint; pct?: number; kind: "changed" | "added" | "removed" | "currency_variant" }
export interface JobPosting { id: string; title: string; location: string; country?: string; function: string; postedAt?: string; url: string }
export interface JobDelta { added: JobPosting[]; removed: JobPosting[]; byFunction: Record<string, number>; newCountries: string[] }
export type ChangeCategory = "pricing" | "packaging" | "feature" | "positioning" | "hiring" | "partnership" | "legal" | "other";
export interface TriageResult { decision: "surface" | "ignore"; category: ChangeCategory; reason: string; confidence: number; model: string }
export interface EvidenceQuote { quote: string; side: "before" | "after"; verified: boolean }
export type TripwireType = "price_change" | "plan_change" | "job_signal" | "keyword" | "page_revert" | "manual";
export interface Tripwire {
  id: string; hypothesisId: string; rivalId: string; type: TripwireType;
  params: Record<string, string | number>;
  windowDays: number; description: string;
  createdAt: string; status: "armed" | "fired" | "expired"; firedByChangeId?: string; firedAt?: string;
}
export interface Hypothesis { id: string; changeId: string; rivalId: string; label: string; explanation: string; tripwires: Tripwire[]; source: "ai" | "library" | "founder" }
export interface Analysis {
  summary: string; evidence: EvidenceQuote[];
  hypotheses: Hypothesis[]; implications: string[]; questionsForFounder: string[];
  model: string; verifiedQuoteCount: number;
}
export interface Change {
  id: string;
  rivalId: string; sourceId: string; sourceType: SourceType;
  fromAt: string; toAt: string;
  evidenceUrlBefore?: string; evidenceUrlAfter?: string;
  hunks: Hunk[];
  signals: { priceChanges: PriceChange[]; planChanges: string[]; jobDelta?: JobDelta; keywordHits: string[] };
  prescore: number;
  status: ItemStatus;
  rejectReason?: string;
  triage?: TriageResult;
  analysis?: Analysis;
  /** How the card was made (lib/rivals/trace.ts). Absent on cards made before it existed. */
  trace?: import("@/lib/rivals/trace").Trace;
  /** A first scan: the entries the rival's own changelog dates in the last weeks (the page minus them is the "before"). */
  basis?: "dated_entries";
  /** For a first scan: the dated entries the change is made of, as the page dates and titles them. */
  entries?: { date: string; title: string }[];
}
export interface Belief {
  id: string; changeId: string; hypothesisId: string | "custom"; customText?: string;
  confidence: number;
  createdAt: string; outcome?: 0 | 1; resolvedAt?: string;
  /** Where the picked explanation was in the model's own order (0 = the model's first). Undefined for the founder's own take. */
  modelRank?: number;
  /** Where it was on screen: explanations are shown in a shuffled order so the list order cannot steer the pick. */
  shownRank?: number;
  /** The confidence check at 80% and above: what the founder did when shown the case against their pick. */
  challenge?: "kept" | "lowered";
  /** The pre-mortem line written at the confidence check: how this call most likely went wrong. Optional, never sent anywhere. */
  premortem?: string;
}

// ---- opportunities ----
export type OppKind = "hackathon" | "pitch_competition" | "demo_day" | "accelerator" | "grant" | "conference" | "meetup" | "competition" | "other";
export interface OppScore { total: number; loc: number; fit: number; value: number; urgency: number; quality: number; costPenalty: number; distanceKm?: number }
export interface Opportunity {
  id: string; source: "devpost" | "devfolio" | "unstop" | "luma" | "generic" | "demo";
  kind: OppKind; title: string; organizer?: string; url: string;
  mode: "online" | "in_person" | "hybrid" | "unknown";
  locationText?: string; city?: string; state?: string; countryCode?: string; lat?: number; lon?: number;
  startAt?: string; endAt?: string; deadlineAt?: string;
  prizeUsd?: number; prizeText?: string; isPaid?: boolean; registrations?: number;
  themes: string[]; flags: string[];
  evidenceQuote?: string;
  score?: OppScore; estHours?: number; status: ItemStatus; rejectReason?: string;
}

// ---- customers ----
export interface RubricAttribute { key: string; label: string; keywords: string[]; weight: number; kind: "positive" | "disqualifier" }
export interface Rubric { attributes: RubricAttribute[]; updatedAt: string; version: number }
export interface OpenerDraft { sentences: { text: string; supported: boolean; evidence: string[] }[]; editedText?: string }
export interface Account {
  id: string; source: "hn_whoishiring" | "ats" | "arbeitnow" | "demo";
  company: string; companyUrl?: string; postUrl: string; postedAt?: string;
  text: string;
  matches: { attributeKey: string; snippet: string }[];
  score: number; disqualifiedBy?: string; status: ItemStatus;
  oneLiner?: string; opener?: OpenerDraft;
}

// ---- decisions, logs, usage ----
export interface Decision {
  id: string; lens: Lens | "tripwire" | "icp" | "budget"; itemId: string;
  choice: string; reason?: string; confidence?: number; createdAt: string;
  /** Rival cards: the founder's gut call (act / watch / ignore), made before the AI's read was shown. Undefined when skipped. */
  gut?: "act" | "watch" | "ignore";
  /** Judgment receipts: the hash of the previous receipt and of this one (see lib/rivals/receipts.ts). Absent on older decisions. */
  prev?: string; hash?: string;
}
export interface Rejection { id: string; lens: Lens; itemId: string; by: "rule" | "ai"; reason: string; createdAt: string; overturned: boolean; overturnReason?: string }
export interface LLMCall { id: string; task: string; provider: string; model: string; tokensIn: number; tokensOut: number; latencyMs: number; cached: boolean; ok: boolean; error?: string; createdAt: string; runId?: string }
export interface Run {
  id: string; startedAt: string; finishedAt?: string; lenses: Lens[]; status: "running" | "done" | "error";
  counters: { read: number; kept: number; needYou: number };
  steps: { name: string; status: "pending" | "running" | "done" | "error"; detail?: string }[];
}
