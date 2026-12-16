"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Matrix4, type Mesh, PerspectiveCamera, ShaderMaterial, Vector2, Vector3 } from "three";
import { OCEAN_FRAG, OCEAN_VERT } from "./shader";
import { BEAM_PERIOD, LAMP_AZ, LAMP_POS, MOON_DIR, SIGNALS, STILL_T, angleDiff, beamAzimuth, beamDir, beamDirAt, beamFacing, coversCopy, facingAt, fromLamp, poseCamera, projectSignals, sinceSwept } from "./scene";

/** sRGB hex to linear light, optionally scaled. */
const lin = (hex: string, k = 1) => {
  const n = parseInt(hex.slice(1), 16);
  return new Vector3(Math.pow(((n >> 16) & 255) / 255, 2.2) * k, Math.pow(((n >> 8) & 255) / 255, 2.2) * k, Math.pow((n & 255) / 255, 2.2) * k);
};

const PALETTES = {
  night: { cZenith: "#020306", cSky: "#060b11", cHorizon: "#131c25", cDeep: "#010305", cScatter: "#0c2c36", cMoon: "#ffecd2", cLamp: "#ffb15a", cLand: "#04070a" },
  // Dawn: the same sea at the end of the watch, the sun just clear of the horizon behind the lighthouse's headland.
  dawn: { cZenith: "#0a121c", cSky: "#1f2c3b", cHorizon: "#b9805c", cDeep: "#02060a", cScatter: "#123440", cMoon: "#ffcf98", cLamp: "#ffb15a", cLand: "#0a0e12" },
};
export type OceanVariant = keyof typeof PALETTES;
const SUN_DIR = new Vector3(Math.sin(0.16) * Math.cos(0.035), Math.sin(0.035), -Math.cos(0.16) * Math.cos(0.035)).normalize();

/** A signal's own light: a slow navigation-light blink, and a bright pulse when the beam sweeps it. */
function glowFor(i: number, t: number, since: number) {
  const phase = ((t + i * 1.37) % 4.2) / 4.2;
  const blink = phase < 0.12 ? Math.sin((phase / 0.12) * Math.PI) : 0;
  const swept = Number.isFinite(since) ? Math.exp(-since * 1.1) * 1.6 : 0;
  return 0.45 + blink * 0.5 + swept;
}

export interface OceanProps {
  /** One still frame (reduced motion, or the poster capture). */
  still: boolean;
  /** The moment the still frame shows (defaults to STILL_T). */
  stillT?: number;
  /** Night watch (the hero) or dawn (the closing call). */
  variant?: OceanVariant;
  /** Render continuously only while on screen. */
  active: boolean;
  labels: React.RefObject<(HTMLDivElement | null)[]>;
  /** x, y: the pointer over the window, for parallax (-1..1). sx, sy: over the scene itself, and `at`, when it last moved there. */
  pointer: React.RefObject<{ x: number; y: number; sx?: number; sy?: number; at?: number }>;
  onReady: () => void;
  /** Labels that would cover this element are hidden. */
  avoid?: React.RefObject<HTMLElement | null>;
  className?: string;
}

function Ocean({ still, stillT = STILL_T, variant = "night", labels, pointer, onReady, avoid }: Omit<OceanProps, "active" | "className">) {
  const dawn = variant === "dawn";
  const smooth = useRef({ x: 0, y: 0 });
  const frames = useRef({ n: 0, acc: 0, count: 0, ready: false });
  const mesh = useRef<Mesh>(null);
  const buf = useMemo(() => new Vector2(), []);
  // The live beam: it turns on its own, or follows the cursor across the sea while the cursor moves.
  const beam = useRef({ az: NaN, cap: 1, last: SIGNALS.map(() => -Infinity), prev: SIGNALS.map(() => 0) });
  const scratch = useRef({ v: new Vector3(), d: new Vector3(), p: new Vector3() });
  const material = useMemo(() => new ShaderMaterial({
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uInvProj: { value: new Matrix4() },
      uCamWorld: { value: new Matrix4() },
      uCamPos: { value: new Vector3() },
      uPixelAngle: { value: 0.001 },
      uExposure: { value: dawn ? 1.15 : 1.3 },
      uMoonDir: { value: (dawn ? SUN_DIR : MOON_DIR).clone() },
      uStars: { value: dawn ? 0.15 : 1 },
      uSunMode: { value: dawn ? 1 : 0 },
      uLampPos: { value: LAMP_POS.clone() },
      uLampAz: { value: LAMP_AZ },
      uBeamDir: { value: new Vector3(0, 0, -1) },
      uBeamPower: { value: dawn ? 0 : 1.9 },
      uFlash: { value: 0 },
      uBuoyPos: { value: SIGNALS.map((s) => s.pos.clone()) },
      uBuoyCol: { value: SIGNALS.map((s) => lin(s.color)) },
      uBuoyGlow: { value: [1, 1, 1] },
      uPing: { value: [1, 1, 1] },
      ...Object.fromEntries(Object.entries(PALETTES[variant]).map(([k, v]) => [k, { value: lin(v) }])),
    },
  }), [dawn, variant]);

  useFrame((state, delta) => {
    // Uniforms are written through the mesh (the render loop's own object), never through the memoised material itself.
    const m = mesh.current;
    if (!m) return;
    const u = (m.material as ShaderMaterial).uniforms;
    // Live time starts at the poster's moment, so the still frame underneath comes alive instead of jumping.
    const t = still ? stillT : stillT + state.clock.elapsedTime;
    const { width, height } = state.size;
    const p = pointer.current ?? { x: 0, y: 0 };
    smooth.current.x += (p.x - smooth.current.x) * Math.min(1, delta * 2.2);
    smooth.current.y += (p.y - smooth.current.y) * Math.min(1, delta * 2.2);
    const cam = poseCamera(state.camera as PerspectiveCamera, { t, aspect: width / height, px: still ? 0 : smooth.current.x, py: still ? 0 : smooth.current.y, motion: !still });

    state.gl.getDrawingBufferSize(buf);
    u.uTime.value = t;
    u.uInvProj.value.copy(cam.projectionMatrixInverse);
    u.uCamWorld.value.copy(cam.matrixWorld);
    u.uCamPos.value.copy(cam.position);
    u.uPixelAngle.value = (2 * Math.tan(((cam.fov / 2) * Math.PI) / 180)) / Math.max(buf.y, 1);
    const b = beam.current;
    const live = !still && !dawn;
    if (!live) {
      beamDir(t, u.uBeamDir.value);
      u.uFlash.value = dawn ? 0 : beamFacing(t);
    } else {
      if (Number.isNaN(b.az)) {
        // Pick up exactly where the still frame's beam is, with the same recent sweeps.
        b.az = beamAzimuth(t);
        SIGNALS.forEach((s, i) => { const since = sinceSwept(t, s.pos); b.last[i] = Number.isFinite(since) ? t - since : -Infinity; b.prev[i] = angleDiff(b.az, fromLamp(s.pos)); });
      }
      const steer = p.at !== undefined && p.sx !== undefined && p.sy !== undefined && performance.now() - p.at < 2400;
      if (steer) {
        // Aim at the sea under the cursor (or far out along it, above the horizon).
        const ray = scratch.current;
        ray.v.set(p.sx!, -p.sy!, 0.5).unproject(cam);
        ray.d.copy(ray.v).sub(cam.position).normalize();
        if (ray.d.y < -0.004) ray.p.copy(cam.position).addScaledVector(ray.d, Math.min(-cam.position.y / ray.d.y, 2500));
        else { ray.d.y = 0; ray.d.normalize(); ray.p.copy(cam.position).addScaledVector(ray.d, 2500); }
        b.az += angleDiff(fromLamp(ray.p), b.az) * Math.min(1, delta * 3.5);
      } else {
        b.az += (delta * Math.PI * 2) / BEAM_PERIOD;
      }
      b.az = angleDiff(b.az, 0);
      beamDirAt(b.az, u.uBeamDir.value);
      // A beam held on the viewer glares less than one sweeping past.
      b.cap += ((steer ? 0.4 : 1) - b.cap) * Math.min(1, delta * 2);
      u.uFlash.value = Math.min(facingAt(b.az), b.cap);
    }

    const spots = projectSignals(cam, width, height);
    SIGNALS.forEach((s, i) => {
      let since = Infinity;
      if (!live) since = dawn ? Infinity : sinceSwept(t, s.pos);
      else {
        // A sweep is the beam crossing the signal's bearing; a beam held on it pings again every couple of seconds.
        const d = angleDiff(b.az, fromLamp(s.pos));
        const crossed = Math.sign(d) !== Math.sign(b.prev[i]) && Math.abs(d) < 0.6 && Math.abs(b.prev[i]) < 0.6;
        if ((crossed && t - b.last[i] > 0.4) || (Math.abs(d) < 0.012 && t - b.last[i] > 2.4)) b.last[i] = t;
        b.prev[i] = d;
        since = t - b.last[i];
      }
      u.uBuoyGlow.value[i] = dawn ? 0 : glowFor(i, t, since);
      u.uPing.value[i] = Number.isFinite(since) ? Math.min(since / 2.2, 1) : 1;
      const el = labels.current?.[i];
      const at = spots[i];
      if (!el) return;
      if (!at || at.x < 140 || at.x > width - 140 || coversCopy(el, at.x, at.y, avoid?.current)) { el.style.visibility = "hidden"; return; }
      el.style.visibility = "visible";
      el.style.transform = `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0)`;
      el.dataset.lit = since < 3.2 ? "1" : "0";
    });

    // Lower the resolution if this device struggles, rather than dropping frames.
    const f = frames.current;
    f.count++;
    if (!still && f.count > 30) {
      f.n++; f.acc += delta;
      if (f.n === 90) {
        const avg = f.acc / f.n;
        const dpr = state.viewport.dpr;
        if (avg > 1 / 38 && dpr > 0.8) state.setDpr(Math.max(0.75, dpr - 0.35));
        f.n = 0; f.acc = 0;
      }
    }
    if (!f.ready) { f.ready = true; requestAnimationFrame(() => requestAnimationFrame(onReady)); }
  });

  return (
    <mesh ref={mesh} frustumCulled={false} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

export default function OceanCanvas({ still, stillT, variant, active, labels, pointer, onReady, avoid, className }: OceanProps) {
  return (
    <Canvas
      className={className}
      flat
      linear
      dpr={[1, 1.5]}
      frameloop={still ? "demand" : active ? "always" : "never"}
      gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }}
      camera={{ fov: 37, near: 0.1, far: 4000, position: [0, 2.4, 0] }}
      onCreated={({ gl }) => gl.setClearColor("#05070a", 1)}
      aria-hidden
    >
      <Ocean still={still} stillT={stillT} variant={variant} labels={labels} pointer={pointer} onReady={onReady} avoid={avoid} />
    </Canvas>
  );
}
