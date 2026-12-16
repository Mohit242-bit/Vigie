"use client";
import { useEffect, useState } from "react";
import { useAISettings, saveAISettings } from "@/lib/settings";
import { clearWorkspace } from "@/lib/store";
import { Btn, Card, H1 } from "@/components/ui/bits";
import { CapacityPanel } from "@/components/ai/CapacityPanel";

export default function Settings() {
  const ai = useAISettings();
  const [h, setH] = useState<{ ai?: Record<string, boolean> } | null>(null);
  useEffect(() => { fetch("/api/health").then((r) => r.json()).then(setH).catch(() => setH({})); }, []);
  const field = "w-full rounded border border-stone-300 px-2 py-1.5 text-sm font-mono";
  return (
    <div className="max-w-2xl">
      <H1>Settings</H1>
      <Card className="space-y-3">
        <h2 className="font-medium">AI</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ai.rulesOnly} onChange={(e) => saveAISettings({ ...ai, rulesOnly: e.target.checked })} /> Rules only (no AI calls; everything still works, with plainer wording)</label>
        <p className="text-xs text-stone-600">Server-side free keys: {h?.ai ? Object.entries(h.ai).map(([k, v]) => `${k} ${v ? "✓" : "–"}`).join(" · ") : "checking…"}</p>
        <p className="text-xs text-stone-600">Optional: use your own free keys. They stay in this browser, are sent only with your requests, and are never logged. Your key is tried first and is not counted against the shared demo limits.</p>
        {(["groq", "gemini", "openrouter"] as const).map((k) => (
          <label key={k} className="block text-sm"><span className="mb-1 block text-stone-600">{k} key</span><input type="password" autoComplete="off" className={field} value={ai.byok[k] ?? ""} onChange={(e) => saveAISettings({ ...ai, byok: { ...ai.byok, [k]: e.target.value || undefined } })} /></label>
        ))}
      </Card>
      <CapacityPanel />
      <Card className="mt-4 space-y-2">
        <h2 className="font-medium">Your data</h2>
        <p className="text-xs text-stone-600">Everything is stored in this browser (IndexedDB). Clearing it cannot be undone.</p>
        <Btn onClick={async () => { if (confirm("Delete all data in the current workspace?")) { await clearWorkspace(); window.location.href = "/"; } }}>Delete this workspace's data</Btn>
      </Card>
    </div>
  );
}
