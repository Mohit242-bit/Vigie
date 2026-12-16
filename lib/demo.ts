"use client";
import { getDB, setWorkspace } from "@/lib/db";
import type { FounderProfile, Rubric } from "@/lib/types";
import demo from "@/data/demo/workspace.json";
import { DEMO_RIVALS, DEMO_SOURCES } from "@/lib/demoRivals";

export const DEFAULT_RUBRIC: Rubric = {
  version: 1, updatedAt: new Date(0).toISOString(),
  attributes: [
    { key: "industry", label: "Fintech, devtools or SaaS", keywords: ["fintech", "developer tools", "devtools", "saas", "api"], weight: 4, kind: "positive" },
    { key: "github", label: "Uses GitHub", keywords: ["github"], weight: 3, kind: "positive" },
    { key: "qa", label: "Hiring QA / testing", keywords: ["qa engineer", "test automation", "quality engineer", "sdet"], weight: 3, kind: "positive" },
    { key: "remote", label: "Remote-friendly", keywords: ["remote"], weight: 2, kind: "positive" },
    { key: "stage", label: "Seed / early stage", keywords: ["seed", "series a", "early-stage", "early stage"], weight: 2, kind: "positive" },
    { key: "big", label: "Very large company", keywords: ["fortune 500", "10,000 employees"], weight: 1, kind: "disqualifier" },
  ],
};

/** Switch to the demo workspace and make sure it has the fictional founder + default rubric. */
export async function enterDemo(): Promise<void> {
  setWorkspace("demo");
  const db = getDB("demo");
  if (!(await db.profile.get("me"))) await db.profile.put(demo.profile as FounderProfile);
  if (!(await db.rubric.get("current"))) await db.rubric.put({ ...DEFAULT_RUBRIC, id: "current" });
  if ((await db.rivals.count()) === 0) { await db.rivals.bulkPut(DEMO_RIVALS); await db.sources.bulkPut(DEMO_SOURCES); }
}

/** Replay the demo story from week 0: forget scans, changes, hypotheses, tripwires, beliefs and rival decisions. Keeps profile and rubric. */
export async function restartDemoStory(): Promise<void> {
  const db = getDB("demo");
  const tables = [db.snapshots, db.changes, db.hypotheses, db.tripwires, db.beliefs, db.runs, db.llmCalls, db.rivals, db.sources];
  await db.transaction("rw", [...tables, db.decisions, db.rejections], async () => {
    await Promise.all(tables.map((t) => t.clear()));
    await db.decisions.where("lens").anyOf("rivals", "tripwire").delete();
    await db.rejections.where("lens").equals("rivals").delete();
    await db.rivals.bulkPut(DEMO_RIVALS);
    await db.sources.bulkPut(DEMO_SOURCES);
  });
}
export async function exitDemo(): Promise<void> { setWorkspace("live"); }
