import clsx from "clsx";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={clsx(
      "rounded-2xl border border-ink/[0.07] bg-white p-5 shadow-[0_1px_0_rgba(18,23,28,0.03),0_12px_32px_-20px_rgba(18,23,28,0.2)]",
      className,
    )}
    {...p}
  />
);

export const Btn = ({ className, variant = "default", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "ghost" }) => (
  <button
    className={clsx(
      "rounded-full px-3.5 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-200 disabled:cursor-not-allowed disabled:opacity-40",
      variant === "primary"
        ? "bg-ink text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(18,23,28,0.25)] hover:bg-[#262d34]"
        : variant === "ghost"
          ? "text-ink-soft hover:bg-ink/[0.05] hover:text-ink"
          : "border border-ink/[0.12] bg-white text-ink shadow-[0_1px_1px_rgba(18,23,28,0.04)] hover:border-ink/25",
      className,
    )}
    {...p}
  />
);

// Text colours are a step darker than the tokens so small text keeps 5.4:1 or better on its tint.
const TONE = {
  gray: "bg-ink/[0.06] text-ink-soft",
  green: "bg-kelp-soft text-[#256544]",
  amber: "bg-brass-soft text-[#7f520c]",
  red: "bg-coral-soft text-[#9c3b1e]",
  blue: "bg-harbor-soft text-[#2f5793]",
} as const;

export const Badge = ({ tone = "gray", children }: { tone?: keyof typeof TONE; children: React.ReactNode }) => (
  <span className={clsx("inline-block rounded-full px-2 py-0.5 text-[11.5px] font-medium", TONE[tone])}>{children}</span>
);

export const H1 = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-8">
    <h1 className="font-display text-[clamp(2.3rem,4.2vw,3.1rem)] leading-[1.02] tracking-[-0.015em] text-ink">{children}</h1>
    {sub && <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-ink-soft">{sub}</p>}
  </div>
);

export const Empty = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-2xl border border-dashed border-ink/[0.15] bg-white/50 p-8 text-center text-sm text-ink-soft">{children}</p>
);
