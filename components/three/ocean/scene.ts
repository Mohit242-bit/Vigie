// The hero's night sea, described once so the WebGL renderer and the HTML labels agree on every position.
// World units are metres: the camera stands 2.4 m above a flat sea at the origin, looking down -z.
import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { SIGNALS as SIGNAL_DATA } from "./signals";

export const CAM_HEIGHT = 2.4;

/** Signals on the water, one per lens, with their light positions as vectors. */
export const SIGNALS = SIGNAL_DATA.map((s) => ({ ...s, pos: new Vector3(...s.pos) }));

/** Directions are (azimuth, elevation) in radians: azimuth 0 is straight ahead, positive to the right. */
const dir = (az: number, el: number) => new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

export const MOON_DIR = dir(0.4, 0.3);
export const LAMP_AZ = -0.345;
export const LAMP_DIST = 520;
export const LAMP_HEIGHT = 12;
export const LAMP_POS = new Vector3(Math.sin(LAMP_AZ) * LAMP_DIST, LAMP_HEIGHT, -Math.cos(LAMP_AZ) * LAMP_DIST);

/** The lighthouse turns once every BEAM_PERIOD seconds. */
export const BEAM_PERIOD = 11;
const BEAM_START = 1.35;
export const beamAzimuth = (t: number) => BEAM_START + (t / BEAM_PERIOD) * Math.PI * 2;
/** The beam's direction for an azimuth: level, dipping just enough to meet the sea far out. */
export const beamDirAt = (az: number, out = new Vector3()) => out.set(Math.sin(az), -0.012, -Math.cos(az)).normalize();
export const beamDir = (t: number, out = new Vector3()) => beamDirAt(beamAzimuth(t), out);

/** Shortest signed angle from b to a, in (-π, π]. */
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Azimuth of a point as seen from the lamp, in the beam's convention. */
export const fromLamp = (p: Vector3) => Math.atan2(p.x - LAMP_POS.x, -(p.z - LAMP_POS.z));

/** How directly a beam at this azimuth faces the camera: 1 when it points straight at us. */
export function facingAt(az: number) {
  const d = angleDiff(az, Math.atan2(-LAMP_POS.x, LAMP_POS.z));
  return Math.exp(-(d * d) / (2 * 0.045 * 0.045));
}
export const beamFacing = (t: number) => facingAt(beamAzimuth(t));

/** Seconds since the beam last swept over each signal: drives the ping on the water and the label highlight. */
export function sinceSwept(t: number, p: Vector3) {
  const per = BEAM_PERIOD;
  const a0 = (fromLamp(p) - BEAM_START) / (Math.PI * 2); // fraction of a turn at which the beam crosses p
  const frac = ((a0 % 1) + 1) % 1;
  const first = frac * per;
  if (t < first) return Infinity;
  return (t - first) % per;
}

/** Vertical field of view that keeps a wide enough horizon on tall screens. */
export function fovFor(aspect: number) {
  const minHalfH = MathUtils.degToRad(18.5);
  const minHalfW = MathUtils.degToRad(aspect < 0.8 ? 24.5 : 29);
  const half = Math.max(minHalfH, Math.atan(Math.tan(minHalfW) / aspect));
  return MathUtils.radToDeg(half * 2);
}

/** Where the horizon sits, as a fraction of the height from the top. Lower on wide screens, to leave sky for the headline. */
export const horizonFor = (aspect: number) => (aspect < 0.8 ? 0.6 : aspect < 1.3 ? 0.66 : 0.7);

export interface Pose { t: number; aspect: number; px?: number; py?: number; motion?: boolean }

/** Poses the camera for a moment: a slow swell, a hint of roll, and a little parallax from the pointer. */
export function poseCamera(cam: PerspectiveCamera, { t, aspect, px = 0, py = 0, motion = true }: Pose) {
  cam.fov = fovFor(aspect);
  cam.aspect = aspect;
  cam.near = 0.1;
  cam.far = 4000;
  const half = MathUtils.degToRad(cam.fov / 2);
  const offset = (horizonFor(aspect) - 0.5) * 2; // NDC distance of the horizon below the centre
  const pitch = Math.atan(offset * Math.tan(half));
  const swell = motion ? Math.sin(t * 0.52) * 0.06 + Math.sin(t * 0.21 + 1.3) * 0.03 : 0;
  cam.position.set(0, CAM_HEIGHT + swell, 0);
  const yaw = (aspect < 0.8 ? 0.028 : 0.06) + px * 0.022;
  const p = pitch + (motion ? Math.sin(t * 0.43 + 0.4) * 0.0035 : 0) - py * 0.01;
  const roll = motion ? Math.sin(t * 0.37) * 0.0065 : 0;
  cam.rotation.set(p, -yaw, roll, "YXZ");
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}

/** The moment the still poster and reduced-motion visitors see: the beam has just swept the signals. */
export const STILL_T = 3.0;

/** Screen position (CSS pixels) of each signal for a camera pose, or null when it is out of view. */
export function projectSignals(cam: PerspectiveCamera, width: number, height: number) {
  const v = new Vector3();
  return SIGNALS.map((s) => {
    v.copy(s.pos).project(cam);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height };
  });
}

/** True when a label pinned at (x, y) (its box standing above the point) would cover the copy block. Coordinates are relative to the label's parent. */
export function coversCopy(label: HTMLElement, x: number, y: number, copy: HTMLElement | null | undefined) {
  const host = label.parentElement;
  if (!copy || !host) return false;
  const o = host.getBoundingClientRect(), c = copy.getBoundingClientRect();
  const w = label.firstElementChild instanceof HTMLElement ? label.firstElementChild.offsetWidth : 260;
  const h = label.firstElementChild instanceof HTMLElement ? label.firstElementChild.offsetHeight : 90;
  const pad = 14;
  return x + w / 2 > c.left - o.left - pad && x - w / 2 < c.right - o.left + pad && y > c.top - o.top - pad && y - h < c.bottom - o.top + pad;
}
