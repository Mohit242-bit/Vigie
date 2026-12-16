import { useId } from "react";

/**
 * Vigie's mark: the lookout's lens. A horizon across it, the sea below, and one signal spotted above the line.
 * Drawn in currentColor so it sits on night or paper; the signal keeps the lamp amber. Same drawing as app/icon.svg.
 */
export function Mark({ size = 28, className, signal = "#f2a541" }: { size?: number; className?: string; signal?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs><clipPath id={id}><circle cx="16" cy="16" r="11.5" /></clipPath></defs>
      <g clipPath={`url(#${id})`}>
        <rect x="0" y="18.6" width="32" height="14" fill="currentColor" opacity="0.2" />
        <path d="M0 22.2h32M0 25.6h32" stroke="currentColor" strokeWidth="0.9" opacity="0.28" />
      </g>
      <circle cx="16" cy="16" r="12.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.9 18.6H28.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="20.6" cy="14.2" r="2.05" fill={signal} />
    </svg>
  );
}

export function Wordmark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "bone" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${tone === "bone" ? "text-bone" : "text-ink"} ${className ?? ""}`}>
      <Mark size={26} />
      <span className="font-display text-[1.6rem] leading-none tracking-[-0.01em]">Vigie</span>
    </span>
  );
}
