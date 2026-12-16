"use client";
import { useEffect, useRef } from "react";

/**
 * The app itself, in 3D: a browser window and a phone showing real screens from the demo workspace. The stage lies tilted
 * back until it is scrolled to, then stands up, and leans a little toward the pointer. Floating cards sit at their own depths,
 * so it has parallax. With reduced motion it is shown upright and still.
 */
export function ProductStage() {
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { el.style.setProperty("--p", "1"); return; }
    const ptr = { x: 0, y: 0 }, cur = { x: 0, y: 0, p: 0 };
    let raf = 0, inView = false;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
      const near = Math.abs(x) < 1.3 && Math.abs(y) < 1.3;
      ptr.x = near ? Math.max(-1, Math.min(1, x)) : 0;
      ptr.y = near ? Math.max(-1, Math.min(1, y)) : 0;
    };
    const tick = () => {
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const raw = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.78)));
      const target = 1 - Math.pow(1 - raw, 3);
      cur.p += (target - cur.p) * 0.12;
      cur.x += (ptr.x - cur.x) * 0.06;
      cur.y += (ptr.y - cur.y) * 0.06;
      el.style.setProperty("--p", cur.p.toFixed(4));
      el.style.setProperty("--mx", cur.x.toFixed(4));
      el.style.setProperty("--my", cur.y.toFixed(4));
      raf = inView ? requestAnimationFrame(tick) : 0;
    };
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView && !raf) raf = requestAnimationFrame(tick); }, { rootMargin: "120px 0px" });
    io.observe(el);
    window.addEventListener("pointermove", move, { passive: true });
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("pointermove", move); };
  }, []);

  return (
    <div ref={stage} className="product-stage relative mx-auto w-full max-w-[1120px]" style={{ ["--p" as string]: 1, ["--mx" as string]: 0, ["--my" as string]: 0 }}>
      <div className="relative aspect-[1/1.5] [perspective:1500px] [perspective-origin:50%_20%] sm:aspect-[16/10.4]">
        <div className="stage-3d absolute inset-0">
          {/* the lamp's light pooled under the devices */}
          <div aria-hidden className="stage-glow absolute inset-x-[6%] bottom-[-6%] top-[26%] rounded-[50%] bg-[radial-gradient(ellipse_at_50%_55%,rgba(242,165,65,0.2),rgba(242,165,65,0.05)_45%,transparent_70%)] blur-2xl" />

          {/* the browser window */}
          <figure className="dev-desktop absolute left-[-7%] top-[2%] w-[104%] overflow-hidden rounded-[2.2cqw] border border-white/[0.11] bg-[#0b0e12] shadow-[0_60px_120px_-40px_rgba(0,0,0,0.95),0_0_0_1px_rgba(0,0,0,0.6)] sm:left-0 sm:top-[2%] sm:w-[79%] sm:rounded-[1.25cqw]">
            <div aria-hidden className="flex h-[5.4cqw] items-center gap-[0.9cqw] border-b border-white/[0.07] bg-[#0e1217] px-[1.8cqw] sm:h-[2.9cqw] sm:gap-[0.55cqw] sm:px-[1.1cqw]">
              {[0, 1, 2].map((i) => <span key={i} className="h-[1.3cqw] w-[1.3cqw] rounded-full bg-white/[0.14] sm:h-[0.75cqw] sm:w-[0.75cqw]" />)}
              <span className="mx-auto flex h-[3.2cqw] items-center gap-[0.8cqw] rounded-full bg-white/[0.05] px-[2.4cqw] font-mono text-[2cqw] text-bone-3 sm:h-[1.75cqw] sm:gap-[0.45cqw] sm:px-[1.4cqw] sm:text-[0.95cqw]">
                <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5.5" y="10.5" width="13" height="9" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
                vigie-nu-six.vercel.app
              </span>
              <span className="w-[4.2cqw] sm:w-[2.6cqw]" />
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- a fixed-size screenshot; next/image would add nothing here */}
            <img src="/app/brief-desktop.webp" width={1600} height={1075} loading="lazy" decoding="async" className="block h-auto w-full"
              alt="The Brief in the demo workspace: week 3 of 8, one Play week button, and the cards that need a decision below it." />
            <div aria-hidden className="stage-sheen pointer-events-none absolute inset-0" />
          </figure>

          {/* the phone */}
          <figure className="dev-phone absolute right-[1%] top-[29%] w-[43%] rounded-[6.4cqw] bg-[#07090c] p-[1.1cqw] shadow-[0_50px_90px_-30px_rgba(0,0,0,0.95),0_0_0_1px_rgba(255,255,255,0.13),inset_0_0_0_1px_rgba(255,255,255,0.05)] sm:right-[0.5%] sm:top-[13%] sm:w-[23.5%] sm:rounded-[3.5cqw] sm:p-[0.6cqw]">
            <div className="relative overflow-hidden rounded-[5.3cqw] bg-[#080a0d] sm:rounded-[2.9cqw]">
              <div aria-hidden className="relative flex h-[5.6cqw] items-center justify-between px-[4.2cqw] font-mono text-[1.9cqw] font-medium text-bone sm:h-[3cqw] sm:px-[2.3cqw] sm:text-[1.02cqw]">
                <span>9:41</span>
                <span className="absolute left-1/2 top-1/2 h-[2.9cqw] w-[11cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-black sm:h-[1.6cqw] sm:w-[6cqw]" />
                <span className="flex items-center gap-[0.6cqw] sm:gap-[0.35cqw]"><span className="h-[1.3cqw] w-[2.4cqw] rounded-[0.4cqw] border border-bone/70 sm:h-[0.72cqw] sm:w-[1.3cqw] sm:rounded-[0.2cqw]" /></span>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element -- a fixed-size screenshot */}
              <img src="/app/brief-phone.webp" width={720} height={1558} loading="lazy" decoding="async" className="block h-auto w-full"
                alt="On a phone: a rival's price change with its quotes, the explanation picked in step one, and the confirmation that the previous call was logged." />
            </div>
          </figure>

          {/* floating cards, each at its own depth */}
          <div aria-hidden className="float-a absolute left-[1%] top-[66%] lg:left-[-2%] hidden w-[27%] rounded-[1.1cqw] border border-white/[0.1] bg-[#10151a]/90 p-[1.1cqw] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:block">
            <p className="font-mono text-[0.82cqw] uppercase tracking-[0.18em] text-moss">Tripwire fired</p>
            <p className="mt-[0.5cqw] text-[1.18cqw] leading-snug text-bone">Brightloom: “New enterprise tier introduced.”</p>
            <p className="mt-[0.4cqw] text-[0.98cqw] leading-snug text-bone-3">It backs <span className="text-bone-2">Upmarket expansion</span>. Your call settles itself.</p>
          </div>
          <div aria-hidden className="float-b absolute left-[44%] top-[-4%] hidden w-[24%] rounded-[1.1cqw] border border-white/[0.1] bg-[#10151a]/90 p-[1.1cqw] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:block">
            <div className="flex items-baseline justify-between">
              <p className="font-mono text-[0.82cqw] uppercase tracking-[0.18em] text-tide">Event</p>
              <p className="text-[1.5cqw] font-semibold leading-none tabular-nums text-bone">77</p>
            </div>
            <p className="mt-[0.3cqw] text-[1.18cqw] leading-snug text-bone">Codegeist 2026 · online</p>
            <p className="mt-[0.55cqw] inline-block rounded-full bg-[#2a2214] px-[0.7cqw] py-[0.2cqw] text-[0.92cqw] text-lamp">+8 h over your October budget</p>
          </div>
          <div aria-hidden className="float-c absolute bottom-[7%] left-[1%] flex items-center gap-[1.6cqw] rounded-[3cqw] border border-white/[0.1] bg-[#161c22]/95 py-[1.6cqw] pl-[1.6cqw] pr-[3cqw] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:bottom-[6%] sm:left-[30%] sm:gap-[0.8cqw] sm:rounded-[1.6cqw] sm:py-[0.8cqw] sm:pl-[0.8cqw] sm:pr-[1.5cqw]">
            <span className="grid h-[4.2cqw] w-[4.2cqw] place-items-center rounded-full bg-moss text-night sm:h-[2.1cqw] sm:w-[2.1cqw]">
              <svg viewBox="0 0 24 24" className="h-[55%] w-[55%]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5 10 17.5 19 7" /></svg>
            </span>
            <span className="text-[3.1cqw] leading-tight text-bone sm:text-[1.3cqw]">Logged: act on it, 60% sure.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
