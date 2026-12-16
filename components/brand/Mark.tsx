import { useId } from "react";

/** Vigie's mark: the view through the lookout's telescope, a sail on the horizon. Same drawing as app/icon.svg. */
export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="15" fill="#13213a" />
      <defs><clipPath id={id}><circle cx="32" cy="32" r="19" /></clipPath></defs>
      <circle cx="32" cy="32" r="19" fill="#f7f1e3" />
      <g clipPath={`url(#${id})`}>
        <circle cx="40" cy="24" r="4.5" fill="#e7b25a" />
        <path d="M10 37 C16 34 20 34 26 37 S36 40 42 37 S50 34 56 37 V56 H10 Z" fill="#2c6e7a" />
        <path d="M22.5 35.2 L28.5 21.5 L28.5 35.2 Z" fill="#13213a" />
        <path d="M20.5 35.6 H31.5 L29.6 38.6 H22.6 Z" fill="#13213a" />
      </g>
      <circle cx="32" cy="32" r="19" fill="none" stroke="#c8963e" strokeWidth="3.2" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className ?? ""}`}>
      <Mark size={26} />
      <span className="font-display text-[1.35rem] font-semibold leading-none tracking-tight text-ink">Vigie</span>
    </span>
  );
}
