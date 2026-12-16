"use client";
// Small write helpers over Dexie shared by the UI and the scan orchestrator.
import { getDB } from "@/lib/db";
import { newId } from "@/lib/ids";
import type { Decision, Lens, Rejection } from "@/lib/types";

export async function saveDecision(d: Omit<Decision, "id" | "createdAt">): Promise<Decision> {
  const full: Decision = { ...d, id: newId("dec"), createdAt: new Date().toISOString() };
  await getDB().decisions.add(full);
  return full;
}

export async function addRejection(lens: Lens, itemId: string, by: Rejection["by"], reason: string): Promise<void> {
  const db = getDB();
  const exists = await db.rejections.where("itemId").equals(itemId).first();
  if (exists) return;
  await db.rejections.add({ id: newId("rej"), lens, itemId, by, reason, createdAt: new Date().toISOString(), overturned: false });
}

/** Overturn a rejection: the item returns to "needs you" and the overturn is logged as a decision (it also teaches future triage). */
export async function overturnRejection(r: Rejection, reason?: string): Promise<void> {
  const db = getDB();
  await db.rejections.update(r.id, { overturned: true, overturnReason: reason });
  if (r.lens === "rivals") await db.changes.update(r.itemId, { status: "overturned" });
  else if (r.lens === "opportunities") await db.opportunities.update(r.itemId, { status: "overturned", rejectReason: undefined });
  else await db.accounts.update(r.itemId, { status: "overturned" });
  await saveDecision({ lens: r.lens, itemId: r.itemId, choice: "overturn", reason });
}

export async function clearWorkspace(): Promise<void> {
  const db = getDB();
  await Promise.all(db.tables.map((t) => t.clear()));
}
