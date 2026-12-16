"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const OceanCanvas = dynamic(() => import("@/components/three/ocean/OceanCanvas"), { ssr: false });

/** The closing call: the hero's sea again, at dawn. The 3D starts only when the section comes near the screen. */
export function Closing({ children }: { children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const labels = useRef<(HTMLDivElement | null)[]>([]);
  const pointer = useRef({ x: 0, y: 0 });
  const [gl, setGl] = useState(false);
  const [near, setNear] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    let ok = false;
    try { const c = document.createElement("canvas"); ok = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { ok = false; }
    /* eslint-disable react-hooks/set-state-in-effect */
    setGl(ok && !new URLSearchParams(window.location.search).has("nogl"));
    setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(window.location.search).has("poster"));
    /* eslint-enable react-hooks/set-state-in-effect */
    const io = new IntersectionObserver(([e]) => { setActive(e.isIntersecting); if (e.isIntersecting) setNear(true); }, { rootMargin: "400px 0px" });
    if (section.current) io.observe(section.current);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={section} aria-label="Open the demo" className="relative isolate overflow-hidden" style={{ height: "clamp(600px, 96svh, 1000px)" }}>
      {/* The dawn poster loads only when the section comes near; until then a gradient of the same sky holds its place. */}
      <div aria-hidden className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `${near ? "url(/hero/dawn.jpg), " : ""}linear-gradient(180deg,#0a121c 0%,#1f2c3b 50%,#9a6c50 70%,#06090c 71%,#05070a 100%)` }} />
      {gl && near && (
        <OceanCanvas
          className={`!absolute inset-0 transition-opacity duration-[1600ms] ease-out ${ready ? "opacity-100" : "opacity-0"}`}
          variant="dawn"
          still={still}
          active={active}
          labels={labels}
          pointer={pointer}
          onReady={() => setReady(true)}
        />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-night via-night/60 to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_44%_34%_at_50%_34%,rgba(5,7,10,0.45),transparent_72%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-night to-transparent" />
      <div className="over-scene relative z-10 mx-auto flex h-full max-w-[1240px] flex-col items-center px-6 pt-[clamp(7rem,20vh,12rem)] text-center sm:px-10">
        {children}
      </div>
    </section>
  );
}
