import clsx from "clsx";
export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => <div className={clsx("rounded-lg border border-stone-200 bg-white p-4", className)} {...p} />;
export const Btn = ({ className, variant = "default", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "ghost" }) => (
  <button className={clsx("rounded px-3 py-1.5 text-sm disabled:opacity-40", variant === "primary" ? "bg-stone-900 text-white hover:bg-stone-700" : variant === "ghost" ? "text-stone-600 hover:bg-stone-100" : "border border-stone-300 hover:bg-stone-100", className)} {...p} />
);
export const Badge = ({ tone = "gray", children }: { tone?: "gray" | "green" | "amber" | "red" | "blue"; children: React.ReactNode }) => (
  <span className={clsx("inline-block rounded px-1.5 py-0.5 text-xs", { gray: "bg-stone-100 text-stone-700", green: "bg-emerald-100 text-emerald-800", amber: "bg-amber-100 text-amber-900", red: "bg-red-100 text-red-800", blue: "bg-sky-100 text-sky-800" }[tone])}>{children}</span>
);
export const H1 = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-5"><h1 className="text-2xl font-semibold tracking-tight">{children}</h1>{sub && <p className="mt-1 text-sm text-stone-600">{sub}</p>}</div>
);
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">{children}</p>;
