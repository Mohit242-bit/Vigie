import type { Change, FounderProfile, Rival, Source } from "@/lib/types";

export interface ReplayWeek { week: string; start: string; changeIds: string[] }
export interface ReplayFixture {
  id: string; title: string; generatedAt: string;
  disclaimer: string;
  founder: FounderProfile;
  rivals: Rival[]; sources: Source[];
  stats: { listed: number; fetched: number; valid: number; changes: number; ruleRejected: number; aiRejected: number; surfaced: number; calls: number; tokensIn: number; tokensOut: number };
  weeks: ReplayWeek[];
  changes: Change[];
  bookmarks: { week: string; label: string }[];
  labels: Record<string, { material: boolean; note: string }>;
  models: { triage: string; analysis: string };
}
