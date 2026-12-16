"use client";
import { useEffect, useState } from "react";
import { onDeviceStatus, type OnDeviceStatus } from "./ondevice";

/** What Chrome says about its built-in model on this computer ("checking" until it answers). */
export function useOnDeviceStatus(): [OnDeviceStatus | "checking", (s: OnDeviceStatus) => void] {
  const [status, setStatus] = useState<OnDeviceStatus | "checking">("checking");
  useEffect(() => {
    let live = true;
    onDeviceStatus().then((s) => { if (live) setStatus(s); });
    return () => { live = false; };
  }, []);
  return [status, setStatus];
}
