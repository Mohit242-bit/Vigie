"use client";
import { useEffect, useRef, useState } from "react";
import { C, at, fade, osc, waveY } from "@/components/art/kit";
import { Birds, Clouds, SEA, SeaBack, SeaFront, Sky } from "@/components/art/scenery";
import { Captain, Gull } from "@/components/art/characters";
import { SANS, Ship } from "@/components/art/props";

const W = 1200, H = 860;
const SPOTTED = [
  { lens: "Rivals", colour: C.coral, text: "a rival raised its prices" },
  { lens: "Opportunities", colour: C.kelp, text: "an event worth your hours" },
  { lens: "Customers", colour: C.harbor, text: "a company that fits, hiring now" },
];
const CYCLE = 3.6;

/**
 * The lookout at sea, drawn in code (the same art as the film). About 30 frames a second, and only while it is on screen and the
 * tab is visible; with reduced motion it is a still.
 */
export function HeroScene() {
  const [t, setT] = useState(2.4);
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, visible = true, last = 0;
    const t0 = performance.now() - 2400;
    const tick = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last > 33) { last = now; setT((now - t0) / 1000); }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); });
    if (ref.current) io.observe(ref.current);
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener("visibilitychange", wake); };
  }, []);

  const shipX = 520 + osc(t, 11, 26);
  const k = Math.floor(t / CYCLE) % SPOTTED.length, local = t % CYCLE;
  const s = SPOTTED[k];
  const scope = osc(t, 5.5, 9) - 6;
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="block h-full w-full" role="img" aria-label="A cartoon ship at sea: a gull with a telescope keeps watch from the crow's nest while the captain steers.">
      <Sky t={t} w={W} h={H} sunX={930} sunY={470} id="hero" />
      <Clouds t={t} w={W} speed={7} />
      <Birds t={t} x={250} y={210} />
      <SeaBack t={t} w={W} h={H} />
      <g transform={at(shipX, waveY(t, shipX, SEA.mid) + 40, 0.92, osc(t, 4.2, 1.6))}>
        <Ship t={t} nest={<Gull t={t} scope={scope} scopeOut={1} mood="alert" />} helm={<g transform="scale(0.5)"><Captain t={t} pose="idle" mood="happy" /></g>} />
      </g>
      <SeaFront t={t} w={W} h={H} />
      <g transform="translate(700 64)" opacity={fade(local, 0.15, CYCLE - 0.15, 0.35)}>
        <rect width={440} height={104} rx={22} fill={C.white} opacity={0.94} />
        <rect width={440} height={104} rx={22} fill="none" stroke={C.ink} strokeWidth={4} />
        <text x={28} y={40} fontSize={20} fontWeight={800} letterSpacing={2.4} fill={C.brass} style={SANS}>SPOTTED THIS WEEK</text>
        <circle cx={36} cy={72} r={9} fill={s.colour} stroke={C.ink} strokeWidth={3} />
        <text x={56} y={80} fontSize={25} fontWeight={700} fill={C.ink} style={SANS}>{s.lens}<tspan fontWeight={400} fill={C.inkSoft}> · {s.text}</tspan></text>
      </g>
    </svg>
  );
}
