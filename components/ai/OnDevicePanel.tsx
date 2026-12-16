"use client";
import { useState } from "react";
import { Btn, Card } from "@/components/ui/bits";
import { downloadOnDeviceModel } from "@/lib/llm/ondevice";
import { useOnDeviceStatus } from "@/lib/llm/useOnDevice";
import { saveAISettings, useAISettings, type OnDeviceMode } from "@/lib/settings";

const MODES: [OnDeviceMode, string][] = [
  ["fallback", "When the free cloud models are busy (default)"],
  ["prefer", "First, for every AI step (most private; the cloud only if it cannot answer)"],
  ["off", "Never"],
];

const STATUS_TEXT = {
  checking: "Checking this browser…",
  unsupported: "This browser has no built-in model. Chrome 148 or later on a desktop or laptop includes one (Gemini Nano). Vigie works the same without it.",
  unavailable: "Chrome has a built-in model, but it cannot run on this computer (Chrome asks for about 22 GB of free disk and a GPU with more than 4 GB of memory, or 16 GB of RAM). Vigie works the same without it.",
  downloadable: "Chrome can download its built-in model once: a few GB, in the background. Nothing goes through Vigie's servers.",
  downloading: "Chrome is downloading the model in the background.",
  available: "Ready on this computer.",
} as const;

/** Settings: the model built into Chrome as an extra AI lane with no quota (lib/llm/ondevice.ts). */
export function OnDevicePanel() {
  const ai = useAISettings();
  const [status, setStatus] = useOnDeviceStatus();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const download = async () => {
    setError(null); setProgress(0);
    try { setStatus(await downloadOnDeviceModel(setProgress)); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setProgress(null); }
  };
  const off = status === "unsupported" || status === "unavailable";
  return (
    <Card className="mt-4 space-y-2" id="on-device" data-testid="on-device-panel">
      <h2 className="font-medium">On-device AI: no quota</h2>
      <p className="text-sm text-stone-700">
        Chrome includes a small model that runs on your own computer. Vigie can give it the same prompts as the cloud models, and its
        answers pass the same checks (the expected format, quotes found word for word on the page). No key, no daily limit, and the
        page text never leaves your computer. It is much smaller than the cloud models, so by default Vigie uses it only when they are
        busy, before plain rules. Cards say which model answered.
      </p>
      <p className="text-sm" role="status" data-testid="on-device-status">
        {STATUS_TEXT[status]}{progress != null ? ` Downloading: ${Math.round(progress * 100)}%.` : ""}
      </p>
      {(status === "downloadable" || status === "downloading") && (
        <Btn onClick={download} disabled={progress != null}>{status === "downloading" ? "Show the download progress" : "Download the on-device model"}</Btn>
      )}
      {error && <p className="text-xs text-red-700">Chrome said: {error}</p>}
      <fieldset className="space-y-1 text-sm" disabled={off}>
        <legend className="mb-1 text-stone-600">Use it</legend>
        {MODES.map(([m, label]) => (
          <label key={m} className="flex items-center gap-2">
            <input type="radio" name="on-device-mode" checked={ai.onDevice === m} onChange={() => saveAISettings({ ...ai, onDevice: m })} /> {label}
          </label>
        ))}
      </fieldset>
    </Card>
  );
}
