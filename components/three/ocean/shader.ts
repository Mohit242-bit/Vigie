// One full-screen pass draws the whole night: sky, moon, stars, a headland with its lighthouse, the sweeping beam, and an
// infinite sea traced per pixel (ray against the plane y = 0) with analytic wave normals. Waves too small for a pixel are
// faded out and their slope moved into the highlight's roughness, so the far sea stays calm instead of shimmering.
// Colours arrive in linear light; the pass tone-maps and encodes for the screen itself, with a little dither against banding.

export const OCEAN_VERT = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const OCEAN_FRAG = /* glsl */ `
precision highp float;
varying vec2 vNdc;

uniform float uTime;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform float uPixelAngle;
uniform float uExposure;

uniform vec3 uMoonDir;
uniform vec3 uLampPos;
uniform vec3 uBeamDir;
uniform float uBeamPower;
uniform float uFlash;
uniform float uLampAz;
uniform float uStars;
uniform float uSunMode;

uniform vec3 uBuoyPos[3];
uniform vec3 uBuoyCol[3];
uniform float uBuoyGlow[3];
uniform float uPing[3];

uniform vec3 cZenith;
uniform vec3 cSky;
uniform vec3 cHorizon;
uniform vec3 cDeep;
uniform vec3 cScatter;
uniform vec3 cMoon;
uniform vec3 cLamp;
uniform vec3 cLand;

#define PI 3.14159265
#define WAVES 16

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

vec3 skyCol(vec3 rd) {
  float h = max(rd.y, 0.0);
  vec3 c = mix(cHorizon, cSky, smoothstep(0.0, 0.3, h));
  c = mix(c, cZenith, smoothstep(0.2, 0.85, h));
  c += cHorizon * 0.55 * exp(-abs(rd.y) * 70.0);
  float md = max(dot(rd, uMoonDir), 0.0);
  c += cMoon * (0.006 * pow(md, 4.0) + 0.03 * pow(md, 60.0) + 0.18 * pow(md, 900.0));
  // a thin high veil of cloud, lit from the moon side
  vec2 q = rd.xz / (rd.y + 0.12) * 1.6 + vec2(uTime * 0.004, 0.0);
  float veil = vnoise(q * 1.3) * 0.6 + vnoise(q * 3.1 + 7.0) * 0.4;
  veil = smoothstep(0.52, 0.95, veil) * smoothstep(0.03, 0.2, h) * (1.0 - smoothstep(0.45, 0.9, h));
  c += (cMoon * 0.007 + cSky * 0.2) * veil * (0.35 + 1.3 * pow(md, 6.0));
  return c;
}

float moonMask(vec3 rd, out vec3 tint) {
  float r = 0.0092;
  float md = clamp(dot(rd, uMoonDir), -1.0, 1.0);
  float a = acos(md);
  float m = smoothstep(r + uPixelAngle, r - uPixelAngle, a);
  vec3 T = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
  vec3 B = cross(T, uMoonDir);
  vec2 q = vec2(dot(rd, T), dot(rd, B)) / r;
  float maria = mix(0.8 + 0.2 * (vnoise(q * 2.2 + 3.0) * 0.65 + vnoise(q * 5.3 + 1.0) * 0.35), 1.0, uSunMode);
  float limb = pow(max(1.0 - dot(q, q), 0.0), 0.25);
  tint = cMoon * mix(2.4, 7.0, uSunMode) * maria * (0.75 + 0.25 * limb);
  return m;
}

float stars(vec3 rd) {
  const float K = 240.0;
  vec3 q = rd * K;
  vec3 id = floor(q);
  float h = hash13(id);
  if (h < 0.9955) return 0.0;
  vec3 c = id + 0.5 + (vec3(hash13(id + 1.3), hash13(id + 2.7), hash13(id + 5.9)) - 0.5) * 0.7;
  float d = length(q - c) / K;
  float s = uPixelAngle * 0.85;
  float tw = 0.7 + 0.3 * sin(uTime * (0.7 + 2.3 * hash13(id + 9.2)) + h * 80.0);
  return exp(-(d * d) / (s * s)) * tw * pow(hash13(id + 3.3), 3.0) * 1.6;
}

// The headland and its lighthouse, far enough to be drawn by direction alone.
float landTop(float az) {
  float x = (az - uLampAz) / 0.17;
  float body = exp(-x * x * 1.6) * 0.0105 + exp(-pow((az - uLampAz + 0.12) / 0.08, 2.0)) * 0.006;
  float rough = (vnoise(vec2(az * 180.0, 1.0)) - 0.5) * 0.0011 * smoothstep(0.0, 0.004, body);
  return body + rough - 0.0049;
}

float spec(vec3 n, vec3 v, vec3 l, float s2) {
  vec3 h = normalize(l + v);
  float ndh = max(dot(n, h), 1e-3);
  float ndv = max(dot(n, v), 0.06);
  float c2 = ndh * ndh;
  float t2 = (1.0 - c2) / c2;
  float D = exp(-t2 / (2.0 * s2)) / (2.0 * PI * s2 * c2 * c2);
  float F = 0.02 + 0.98 * pow(1.0 - max(dot(h, v), 0.0), 5.0);
  return D * F / (4.0 * ndv) * step(0.0, l.y);
}

vec3 waterNormal(vec2 xz, float foot, out float slopeVar) {
  vec2 g = vec2(0.0);
  slopeVar = 0.0;
  float L = 24.0;
  for (int i = 0; i < WAVES; i++) {
    float fi = float(i);
    float a = 0.35 + (hash12(vec2(fi, 1.7)) - 0.5) * 2.1;
    vec2 d = vec2(cos(a), sin(a));
    float k = 2.0 * PI / L;
    float w = sqrt(9.81 * k);
    float slope = 0.085 * (0.75 + 0.5 * hash12(vec2(fi, 4.2)));
    float ph = hash12(vec2(fi, 9.1)) * 6.2831;
    float lod = smoothstep(1.4, 0.45, foot * 2.2 / L);
    g += d * (slope * cos(dot(d, xz) * k - w * uTime * 0.85 + ph)) * lod;
    slopeVar += (1.0 - lod) * 0.5 * slope * slope;
    L *= 0.77;
  }
  return normalize(vec3(-g.x, 1.0, -g.y));
}

float beamGlow(vec3 ro, vec3 rd, float tMax) {
  vec3 w0 = ro - uLampPos;
  float b = dot(rd, uBeamDir);
  float d = dot(rd, w0);
  float e = dot(uBeamDir, w0);
  float sin2 = max(1.0 - b * b, 0.0025);
  float t = clamp((b * e - d) / sin2, 0.0, tMax);
  vec3 pr = ro + rd * t;
  float s = dot(pr - uLampPos, uBeamDir);
  if (s < 0.0) return 0.0;
  vec3 pb = uLampPos + uBeamDir * s;
  float dist = length(pr - pb);
  float w = 1.1 + s * 0.05;
  float dust = 0.75 + 0.25 * vnoise(vec2(s * 0.03 - uTime * 0.25, dist * 0.2));
  return exp(-(dist * dist) / (w * w)) / (w * sqrt(sin2)) * exp(-s * 0.0035) * dust;
}

void main() {
  vec4 vp = uInvProj * vec4(vNdc, 1.0, 1.0);
  vec3 rd = normalize((uCamWorld * vec4(normalize(vp.xyz / vp.w), 0.0)).xyz);
  vec3 ro = uCamPos;
  float px = uPixelAngle;

  float az = atan(rd.x, -rd.z);
  float el = asin(clamp(rd.y, -1.0, 1.0));

  // ---- sky
  vec3 col = skyCol(rd);
  col += vec3(0.85, 0.9, 1.0) * uStars * stars(rd) * smoothstep(0.03, 0.22, rd.y) * (1.0 - smoothstep(0.94, 0.999, dot(rd, uMoonDir)));
  vec3 mt;
  float mm = moonMask(rd, mt);
  col = mix(col, mt, mm);

  // ---- sea
  float tW = 1e6;
  if (rd.y < 0.0) {
    tW = -ro.y / rd.y;
    vec3 p = ro + rd * tW;
    float foot = tW * px / max(-rd.y, 0.012);
    float sv;
    vec3 n = waterNormal(p.xz, foot, sv);
    vec3 v = -rd;
    float ndv = max(dot(n, v), 0.0);
    float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
    vec3 r = reflect(rd, n);
    r.y = abs(r.y);
    vec3 body = cDeep + cScatter * clamp((1.0 - n.y) * 9.0, 0.0, 1.0) * 0.5;
    vec3 c = mix(body, skyCol(r), fres);
    c += cMoon * spec(n, v, uMoonDir, 0.0013 + sv) * 0.3;
    vec3 Ll = normalize(uLampPos - p);
    c += cLamp * spec(n, v, Ll, 0.0007 + sv) * (0.05 + uFlash * 1.6 + uBeamPower * 0.02);
    for (int i = 0; i < 3; i++) {
      vec3 Lb = normalize(uBuoyPos[i] - p);
      c += uBuoyCol[i] * spec(n, v, Lb, 0.0035 + sv) * 0.008 * uBuoyGlow[i];
      float dd = length(p.xz - uBuoyPos[i].xz);
      float pr = uPing[i];
      float R = 0.6 + pr * 7.5;
      float ringW = 0.1 + foot * 0.7;
      float ring = exp(-pow((dd - R) / ringW, 2.0)) * (1.0 - pr) * (1.0 - pr) * step(pr, 0.999);
      c += uBuoyCol[i] * ring * 0.55;
      c += uBuoyCol[i] * exp(-dd * dd / 2.2) * 0.03 * uBuoyGlow[i];
    }
    float haze = 1.0 - exp(-tW * 0.0028);
    vec3 hz = skyCol(normalize(vec3(rd.x, 0.0, rd.z)));
    c = mix(c, hz, haze);
    float seam = smoothstep(-px * 1.5, 0.0, rd.y);
    col = mix(c, col, seam);
  }

  // ---- headland and lighthouse, in front of the far sea
  float top = landTop(az);
  float landA = smoothstep(top + px, top - px, el) * smoothstep(-0.0054 - px, -0.0054 + px, el) * step(abs(az - uLampAz + 0.03), 0.36);
  vec3 lampDir = normalize(uLampPos - ro);
  float lampAz = atan(lampDir.x, -lampDir.z);
  float lampEl = asin(lampDir.y);
  float dx = az - lampAz;
  float towerHalf = mix(0.0016, 0.0011, clamp((el - top) / max(lampEl - top, 1e-4), 0.0, 1.0));
  float tower = smoothstep(towerHalf + px, towerHalf - px, abs(dx)) * step(el, lampEl - 0.0006) * step(top - 0.002, el);
  float land = max(landA, tower);
  col = mix(col, cLand + cHorizon * 0.12 * (1.0 - smoothstep(-0.005, 0.01, el)), land);
  tW = mix(tW, min(tW, 520.0), land);

  // ---- the lamp, its glare when the beam faces us, and the beam itself
  float la = acos(clamp(dot(rd, lampDir), -1.0, 1.0));
  col += cLamp * (exp(-(la * la) / (px * px * 2.2)) * 2.2 + exp(-(la * la) / 0.00006) * 0.12);
  col += cLamp * uFlash * (exp(-(la * la) / 0.0009) * 1.3 + exp(-(la * la) / 0.03) * 0.16);
  col += cLamp * beamGlow(ro, rd, tW) * uBeamPower;

  // ---- the signals' lights
  for (int i = 0; i < 3; i++) {
    vec3 bd = normalize(uBuoyPos[i] - ro);
    float ba = acos(clamp(dot(rd, bd), -1.0, 1.0));
    float dist = length(uBuoyPos[i] - ro);
    float core = exp(-(ba * ba) / (px * px * 2.4));
    float halo = exp(-(ba * ba) / pow(0.07 / dist + px * 2.0, 2.0));
    col += uBuoyCol[i] * (core * 1.6 + halo * 0.5) * uBuoyGlow[i];
  }

  // ---- tone map, encode, dither
  col = 1.0 - exp(-col * uExposure);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash12(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0 * 1.6;
  gl_FragColor = vec4(col, 1.0);
}
`;
