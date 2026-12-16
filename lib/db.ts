import Dexie, { type Table } from "dexie";
import type {
  FounderProfile, Rival, Source, Snapshot, Change, Hypothesis, Tripwire, Belief, Opportunity,
  Rubric, Account, Decision, Rejection, LLMCall, Run,
} from "./types";

export class VigieDB extends Dexie {
  profile!: Table<FounderProfile, string>;
  rivals!: Table<Rival, string>;
  sources!: Table<Source, string>;
  snapshots!: Table<Snapshot, string>;
  changes!: Table<Change, string>;
  hypotheses!: Table<Hypothesis, string>;
  tripwires!: Table<Tripwire, string>;
  beliefs!: Table<Belief, string>;
  opportunities!: Table<Opportunity, string>;
  rubric!: Table<Rubric & { id: "current" }, string>;
  accounts!: Table<Account, string>;
  decisions!: Table<Decision, string>;
  rejections!: Table<Rejection, string>;
  llmCalls!: Table<LLMCall, string>;
  llmCache!: Table<{ key: string; value: unknown; createdAt: string }, string>;
  runs!: Table<Run, string>;
  settings!: Table<{ key: string; value: unknown }, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      profile: "&id",
      rivals: "&id, name",
      sources: "&id, rivalId, type, engine",
      snapshots: "&id, sourceId, fetchedAt, hash",
      changes: "&id, rivalId, sourceId, toAt, status",
      hypotheses: "&id, changeId, rivalId",
      tripwires: "&id, hypothesisId, rivalId, status",
      beliefs: "&id, changeId, hypothesisId",
      opportunities: "&id, source, kind, deadlineAt, status",
      rubric: "&id",
      accounts: "&id, source, company, status",
      decisions: "&id, lens, itemId, createdAt",
      rejections: "&id, lens, itemId, createdAt, overturned",
      llmCalls: "&id, createdAt, task, provider",
      llmCache: "&key",
      runs: "&id, startedAt",
      settings: "&key",
    });
  }
}

// Two databases: "vigie" (the founder's own data) and "vigie-demo" (demo profile + Replay 2025 decisions).
export type Workspace = "live" | "demo";
const instances: Record<string, VigieDB> = {};
export function activeWorkspace(): Workspace {
  return typeof window !== "undefined" && localStorage.getItem("vigie.workspace") === "demo" ? "demo" : "live";
}
export function setWorkspace(ws: Workspace) {
  localStorage.setItem("vigie.workspace", ws);
}
export function getDB(ws: Workspace = activeWorkspace()): VigieDB {
  const name = ws === "demo" ? "vigie-demo" : "vigie";
  return (instances[name] ??= new VigieDB(name));
}
