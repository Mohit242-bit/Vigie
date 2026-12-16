import clsx from "clsx";
export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={clsx("rounded-xl border border-ink/10 bg-white p-4 shadow-[0_1px_2px_rgba(19,33,58,0.05)]", className)} {...p} />;
export const Btn = ({ className, variant = "default", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "ghost" }) => (
  <button className={clsx("rounded-md px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40", variant === "primary" ? "bg-ink text-white shadow-sm hover:bg-ink-soft" : variant === "ghost" ? "text-ink-soft hover:bg-ink/5" : "border border-ink/15 bg-white text-ink hover:border-ink/30", className)} {...p} />
);
export const Badge = ({ tone = "gray", children }: { tone?: "gray" | "green" | "amber" | "red" | "blue"; children: React.ReactNode }) => (
  <span className={clsx("inline-block rounded px-1.5 py-0.5 text-xs", { gray: "bg-stone-100 text-stone-700", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-900", red: "bg-red-100 text-red-800", blue: "bg-sky-100 text-sky-800" }[tone])}>{children}</span>
);
export const H1 = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-6"><h1 className="font-display text-3xl font-semibold text-ink">{children}</h1>{sub && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-soft">{sub}</p>}</div>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-xl border border-dashed border-ink/20 p-6 text-center text-sm text-ink-soft">{children}</p>;
