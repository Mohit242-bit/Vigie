import clsx from "clsx";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={clsx(
      "rounded-2xl border border-ink/[0.08] bg-white p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.035),0_24px_48px_-28px_rgba(0,0,0,0.9)]",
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
        ? "bg-lamp text-night shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_28px_-14px_rgba(242,165,65,0.7)] hover:bg-lamp-2"
        : variant === "ghost"
          ? "text-ink-soft hover:bg-ink/[0.05] hover:text-ink"
          : "border border-ink/[0.13] bg-white text-ink hover:border-ink/30 hover:bg-paper-deep",
      className,
    )}
    {...p}
  />
);

// On the night tokens each pair keeps at least 6:1 (kelp 7.6, brass 7.7, coral 6.1, harbor 7.1).
const TONE = {
  gray: "bg-ink/[0.07] text-ink-soft",
  green: "bg-kelp-soft text-kelp",
  amber: "bg-brass-soft text-brass",
  red: "bg-coral-soft text-coral",
  blue: "bg-harbor-soft text-harbor",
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
