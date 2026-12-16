"use client";
import Link from "next/link";
import { useAISettings } from "@/lib/settings";
import { useCapacity, nextResetLocal } from "@/lib/llm/useCapacity";
import { Card } from "@/components/ui/bits";
import { useOnDeviceStatus } from "@/lib/llm/useOnDevice";

/**
 * Shown only when AI is actually going to be thin. `cachedStory` = the page is the demo story, whose AI answers are pre-saved,
 * so a dry quota does not matter there and the notice stays quiet.
 */
export function CapacityNotice({ cachedStory = false }: { cachedStory?: boolean }) {
  const ai = useAISettings();
  const { cap } = useCapacity();
  const [device] = useOnDeviceStatus();
  const deviceOn = ai.onDevice !== "off" && device === "available";
  const deviceTip = deviceOn
    ? " Meanwhile the model built into Chrome answers on this computer, with no quota."
    : device === "downloadable" || device === "downloading" ? " Or turn on the model built into Chrome, which has no quota (Settings)." : "";
  if (!cap || ai.rulesOnly || Object.values(ai.byok).some(Boolean)) return null;
  if (cachedStory && (cap.bakedEntries ?? 0) > 0) return null;
  if (cap.mode === "full") return null;
  if (cap.lanes.length === 0) {
    return (
      <Card className="mb-4 border-stone-300 bg-stone-50 text-sm" role="status" data-testid="capacity-notice">
        <p className="font-medium">AI is not switched on for this deployment</p>
        <p className="mt-1 text-stone-700">Scans still work: Vigie drops noise and shows changes with plain rules, and each card says so. Paste your own free key in <Link className="underline" href="/settings#ai-capacity">Settings</Link> to get AI explanations.</p>
      </Card>
    );
  }
  const out = cap.mode === "rules_only";
  return (
    <Card className="mb-4 border-amber-300 bg-amber-50 text-sm" role="status" data-testid="capacity-notice">
      <p className="font-medium">{out ? "The shared free AI quota is used up for now" : "The shared free AI quota is running low"}</p>
      <p className="mt-1 text-stone-700">
        {out
          ? `Scans still work: Vigie drops noise and shows changes with plain rules, and each card says so. AI explanations come back when the free quota resets (about ${nextResetLocal()} your time). `
          : "Scans still work. If the quota runs out Vigie switches to plain rules and says so on each card. "}
        {deviceTip && <>{deviceTip.trim()} </>}You can also paste your own free key in <Link className="underline" href="/settings#ai-capacity">Settings</Link>.
      </p>
    </Card>
  );
}
