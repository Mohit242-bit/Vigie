"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { getDB } from "@/lib/db";

/** undefined = loading, null = none yet. */
export function useProfile() {
  return useLiveQuery(async () => (await getDB().profile.get("me")) ?? null, [], undefined);
}
