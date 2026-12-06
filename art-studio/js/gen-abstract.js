/* Aether — Abstract generators */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const f = (hex) => C.f(C.hex(hex));
  const fillBg = (ctx, t, rgb) => { ctx.fillStyle = C.rgba(rgb); ctx.fillRect(0, 0, t.w, t.h); };

  /* ============================ AURA GRADIENT ============================ */
  const AURA_FS = `
uniform vec3 uBg, uC0, uC1, uC2, uC3, uC4;
uniform vec2 uP0, uP1, uP2, uP3, uP4;
uniform float uR, uWarp, uCount;
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec2 p = uv + uWarp * 0.18 * vec2(fbm(uv * 1.4 + uSeed.xy * 10. + uTime * 0.05, 4), fbm(uv * 1.4 + uSeed.zw * 10. + 5. - uTime * 0.04, 4));
  p += 0.06 * vec2(sin(uTime * 0.31), cos(uTime * 0.23));
  vec3 acc = uBg * 0.25; float tw = 0.25;
  #define BLOB(P, Cc, I) if (float(I) < uCount) { float d = length(p - P); float w = exp(-d * d / (uR * uR)); acc += Cc * w; tw += w; }
  BLOB(uP0, uC0, 0) BLOB(uP1, uC1, 1) BLOB(uP2, uC2, 2) BLOB(uP3, uC3, 3) BLOB(uP4, uC4, 4)
  vec3 col = acc / tw;
  col = mix(uBg, col, smoothstep(0.0, 0.6, tw - 0.25));
  fragColor = vec4(col + dither(fc) * 2., 1.);
}`;
  const AURA_SETS = {
    'Peach': ['#fff1e6', '#ffb4a2', '#e5989b', '#ffcdb2', '#b5838d', '#f8edeb'],
    'Lagoon': ['#e0fbfc', '#3d5a80', '#98c1d9', '#5ce1e6', '#ee6c4d', '#c2f0f0'],
    'Iris': ['#f3f0ff', '#7b2cbf', '#c77dff', '#ff8fab', '#5a189a', '#e0aaff'],
    'Citrus': ['#fffbe6', '#ffbe0b', '#fb5607', '#ff006e', '#ffd166', '#fff1b8'],
    'Mint': ['#f1faee', '#2ec4b6', '#cbf3f0', '#80ed99', '#38a3a5', '#ffbf69'],
    'Night': ['#0b0b1a', '#3a0ca3', '#4361ee', '#f72585', '#4cc9f0', '#7209b7'],
    'Dune': ['#f4ede4', '#d4a373', '#e9c46a', '#e76f51', '#ccd5ae', '#faedcd'],
    'Ocean': ['#03045e', '#0077b6', '#00b4d8', '#90e0ef', '#caf0f8', '#023e8a'],
  };
  A.register({
    animated: true,
    id: 'aura', name: 'Aura Gradient', category: 'Abstract', blurb: 'Soft glowing color clouds',
    fx: { grain: 0.35, vignette: 0 },
    params: [
      P.select('set', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(AURA_SETS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('count', 'Blobs', 2, 5, 4, 1),
      P.range('soft', 'Softness', 0.15, 0.8, 0.38),
      P.range('warp', 'Swirl', 0, 2, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const set = AURA_SETS[rng.or(p.set, rng.pick(Object.keys(AURA_SETS)), p.set)].map(f);
      const ar = t.aspect;
      const pos = () => [rng.range(-0.55, 0.55) * ar, rng.range(-0.55, 0.55)];
      const cols = rng.shuffle(set.slice(1));
      await t.shade(AURA_FS, {
        uBg: set[0], uC0: cols[0], uC1: cols[1], uC2: cols[2], uC3: cols[3], uC4: cols[4],
        uP0: pos(), uP1: pos(), uP2: pos(), uP3: pos(), uP4: pos(), uR: p.soft, uWarp: p.warp, uCount: p.count,
      });
    },
  });

  /* ============================ LIQUID MARBLE ============================ */
  const MARBLE_FS = `
uniform vec3 uC0, uC1, uC2, uC3, uVein;
uniform float uScale, uWarp, uVeins, uSpin;
vec3 ramp(float t){
  t = clamp(t, 0., 1.) * 3.;
  return t < 1. ? mix(uC0, uC1, smoothstep(0., 1., t)) : t < 2. ? mix(uC1, uC2, smoothstep(1., 2., t)) : mix(uC2, uC3, smoothstep(2., 3., t));
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float r = length(uv);
  float a = uSpin * exp(-r * 1.5);
  uv = mat2(cos(a), sin(a), -sin(a), cos(a)) * uv;
  vec2 p = uv * uScale + uSeed.xy * 20. + vec2(0.02, 0.012) * uTime;
  vec2 q = vec2(fbm(p, 4), fbm(p + vec2(5.2, 1.3), 4));
  vec2 s = vec2(fbm(p + uWarp * 3.5 * q + vec2(1.7, 9.2), 5), fbm(p + uWarp * 3.5 * q + vec2(8.3, 2.8), 5));
  float v = fbm(p + uWarp * 3.5 * s, 6);
  vec3 col = ramp(0.5 + v * 1.5 + 0.35 * s.x);
  col = mix(col, ramp(0.5 + q.y * 1.6), 0.2);
  // fine veins along iso-lines of the warped field
  float vf = v * 3.2 + s.y * 1.2;
  float vein = abs(fract(vf) - 0.5);
  float w = fwidth(vf);
  float line = 1. - smoothstep(0.0, w * 1.2 + 0.006, vein);
  float soft = 1. - smoothstep(0.0, 0.06, vein);
  col = mix(col, uVein, (line * 0.85 + soft * 0.25) * uVeins);
  // sheen
  col += 0.06 * smoothstep(0.1, 0.5, s.x);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const MARBLE_SETS = {
    'Carrara': ['#f5f3ef', '#d9d6d0', '#9a9792', '#5a5852', '#c9a24a'],
    'Nero': ['#0d0d0f', '#25252a', '#44444c', '#77777f', '#d4af37'],
    'Malachite': ['#0b3d2e', '#1b6b4a', '#2f9e6e', '#a8e0c0', '#e9f7ef'],
    'Lapis': ['#0a1a4a', '#16307a', '#2a56b8', '#a7c0f0', '#e0c068'],
    'Rose quartz': ['#fff5f5', '#f7d0d6', '#e8a0b0', '#b5607a', '#ffffff'],
    'Agate': ['#2a1410', '#7a3b22', '#d07a3c', '#f2d3a6', '#fff5e6'],
    'Psychedelic': ['#3a0ca3', '#f72585', '#ffbe0b', '#4cc9f0', '#ffffff'],
    'Ocean': ['#001219', '#005f73', '#0a9396', '#94d2bd', '#e9d8a6'],
  };
  A.register({
    animated: true,
    id: 'marble', name: 'Liquid Marble', category: 'Abstract', blurb: 'Swirling stone and paint',
    fx: { grain: 0.1, vignette: 0.15 },
    params: [
      P.select('set', 'Stone', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(MARBLE_SETS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('scale', 'Scale', 0.3, 3, 0.9),
      P.range('warp', 'Flow', 0.2, 1.6, 1),
      P.range('veins', 'Veins', 0, 1, 0.6),
      P.range('spin', 'Swirl', -4, 4, 0),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const set = MARBLE_SETS[rng.or(p.set, rng.pick(Object.keys(MARBLE_SETS)), p.set)].map(f);
      await t.shade(MARBLE_FS, { uC0: set[0], uC1: set[1], uC2: set[2], uC3: set[3], uVein: set[4], uScale: p.scale, uWarp: p.warp, uVeins: p.veins, uSpin: p.spin });
    },
  });

  /* ============================ TOPOGRAPHY ============================ */
  const TOPO_FS = `
uniform float uMode, uLevels, uScale, uLine;
uniform vec3 uBg, uInk, uLow, uMid, uHigh;
float H(vec2 p){
  float h = fbm(p, 5) + 0.18 * (ridged(p * 0.45 + 3.3, 3) - 0.5);
  return h;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec2 p = uv * uScale + uSeed.xy * 30. + vec2(0.015, 0.006) * uTime;
  float h = H(p);
  float lv = h * uLevels;
  float fw = max(fwidth(lv), 1e-5);
  float dmin = abs(fract(lv + 0.5) - 0.5) / fw;          // distance to a contour, in pixels
  float minor = 1. - smoothstep(uLine * 0.5 - 0.5, uLine * 0.5 + 0.5, dmin);
  float lv5 = lv / 5.;
  float fw5 = max(fwidth(lv5), 1e-5);
  float dmaj = abs(fract(lv5 + 0.5) - 0.5) / fw5;
  float major = 1. - smoothstep(uLine * 0.8 - 0.5, uLine * 0.8 + 0.5, dmaj);
  float fr = 0.5 - abs(fract(lv + 0.5) - 0.5);
  // hillshade
  float e = 0.002 * uScale;
  float hx = H(p + vec2(e, 0.)) - h, hy = H(p + vec2(0., e)) - h;
  vec3 n = normalize(vec3(-hx, -hy, e * 1.6));
  float shade = clamp(dot(n, normalize(vec3(-0.6, 0.6, 0.6))), 0., 1.);
  vec3 col;
  if (uMode < 0.5) { // colored map
    float t = clamp(h * 1.4 + 0.5, 0., 1.);
    vec3 base = t < 0.5 ? mix(uLow, uMid, t * 2.) : mix(uMid, uHigh, t * 2. - 1.);
    base = mix(base, base * floor(t * 12.) / 12. + base * 0.5, 0.25);
    col = base * (0.65 + 0.5 * shade);
    col = mix(col, uInk, minor * 0.45 + major * 0.75);
  } else {
    col = uBg * (uMode > 1.5 ? 1. : (0.97 + 0.05 * shade));
    float glow = uMode > 2.5 ? exp(-dmin * 0.25) * 0.35 : 0.;
    col = mix(col, uInk, clamp(minor * 0.55 + major * 0.9 + glow, 0., 1.));
  }
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const TOPO_MODES = {
    'Atlas': { mode: 0, bg: '#f2ede0', ink: '#5a3a1e', low: '#5f8f6a', mid: '#d8c58a', high: '#f6f1ea' },
    'Paper': { mode: 1, bg: '#f1e9d8', ink: '#7a4a2a' },
    'Blueprint': { mode: 2, bg: '#0f2f57', ink: '#d6e6ff' },
    'Neon': { mode: 3, bg: '#07070c', ink: '#3cf2c8' },
    'Ink': { mode: 1, bg: '#f7f7f5', ink: '#141414' },
    'Sunset': { mode: 0, bg: '#fff', ink: '#2b1636', low: '#3a2d6b', mid: '#d9576b', high: '#ffd29a' },
  };
  A.register({
    animated: true,
    id: 'topo', name: 'Topography', category: 'Abstract', blurb: 'Contour lines of imaginary lands',
    fx: { grain: 0.12, vignette: 0.1 },
    params: [
      P.select('look', 'Look', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(TOPO_MODES).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('levels', 'Lines', 6, 60, 22, 1),
      P.range('scale', 'Zoom out', 0.4, 3, 1.1),
      P.range('line', 'Line weight', 1, 4, 1.6),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const m = TOPO_MODES[rng.or(p.look, rng.pick(Object.keys(TOPO_MODES)), p.look)];
      await t.shade(TOPO_FS, {
        uMode: m.mode, uLevels: p.levels, uScale: p.scale, uLine: p.line * Math.max(1, t.u / 1400),
        uBg: f(m.bg), uInk: f(m.ink), uLow: f(m.low || m.bg), uMid: f(m.mid || m.bg), uHigh: f(m.high || m.bg),
      });
    },
  });

  /* ============================ SYNTHWAVE ============================ */
  const SYNTH_FS = `
uniform vec3 uSkyTop, uSkyHor, uSunTop, uSunBot, uGrid, uMount, uFloor;
uniform float uHor, uSunR, uGridDen, uMountH, uStripes;
float mountain(float x){
  float side = smoothstep(0.12, 0.55, abs(x));
  float m = ridged(vec2(x * 3. + uSeed.x * 10., 1.7), 5) * 0.7 + fbm(vec2(x * 6., 4.1), 3) * 0.2;
  return side * m * uMountH;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float y = uv.y - uHor;
  vec3 col;
  float px = 1. / uRes.y;
  if (y >= 0.) {
    col = mix(uSkyHor, uSkyTop, pow(clamp(y / 0.55, 0., 1.), 0.6));
    col += starField(uv * 1.3 + uSeed.zw, 0.7, 0.9, uSeed.x) * smoothstep(0.15, 0.45, y);
    // sun
    vec2 sp = uv - vec2(0., uHor + uSunR * 0.62);
    float d = length(sp);
    float glow = exp(-max(d - uSunR, 0.) * 9.) * 0.55;
    col += mix(uSunBot, uSunTop, 0.5) * glow;
    if (d < uSunR) {
      float k = (sp.y / uSunR) * 0.5 + 0.5;
      vec3 sc = mix(uSunBot, uSunTop, k);
      float cut = 1.;
      if (sp.y < uSunR * 0.25 && uStripes > 0.5) {
        float yy = (uSunR * 0.25 - sp.y) / (uSunR * 1.25);
        float band = fract(yy * 7.);
        float gap = 0.12 + yy * 0.45;
        cut = smoothstep(gap - 0.02, gap + 0.02, band);
      }
      float edge = smoothstep(uSunR, uSunR - 2. * px, d);
      col = mix(col, sc * 1.15, edge * cut);
    }
    // mountains
    float mh = mountain(uv.x);
    if (y < mh) {
      vec3 mc = uMount * (0.45 + 0.55 * (y / max(mh, 1e-3)));
      float rim = smoothstep(3. * px, 0., mh - y);
      // wire lines on the slopes
      float wl = abs(fract(uv.x * 40.) - 0.5);
      float wire = smoothstep(0.06, 0.0, wl) * 0.25 * smoothstep(0., 0.6, (mh - y) / max(mh, 1e-3));
      col = mc + uGrid * (rim * 0.9 + wire);
    }
    col += uSkyHor * exp(-y * 30.) * 0.5;
  } else {
    // perspective grid floor
    float z = 0.35 / -y;
    vec2 g = vec2(uv.x * z, z + uTime * 1.2) * uGridDen;
    vec2 gw = fwidth(g);
    vec2 gl = abs(fract(g - 0.5) - 0.5) / max(gw, 1e-5);
    float line = 1. - min(min(gl.x, gl.y), 1.);
    float fade = exp(-z * 0.12);
    col = uFloor;
    col += uGrid * line * (0.4 + 0.9 * fade);
    col += uGrid * exp(-min(gl.x, gl.y) * 0.25) * 0.25 * fade;
    // reflection of sun on the floor
    col += mix(uSunBot, uSunTop, 0.3) * exp(-abs(uv.x) * 6.) * exp(y * 14.) * 0.45;
    col += uSkyHor * exp(y * 40.) * 0.6;
  }
  col = 1. - exp(-col * 1.4);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const SYNTH_SETS = {
    'Outrun': { top: '#0b0221', hor: '#ff2a6d', sunT: '#ffe66d', sunB: '#ff2a6d', grid: '#05d9e8', mount: '#2b0a3d', floor: '#0b0221' },
    'Vapor': { top: '#1a1440', hor: '#ff71ce', sunT: '#fffb96', sunB: '#ff71ce', grid: '#01cdfe', mount: '#3a1d6e', floor: '#120c2e' },
    'Sunset': { top: '#1d0b2e', hor: '#ff7b39', sunT: '#ffd23f', sunB: '#ee4266', grid: '#ff9f1c', mount: '#3d0f2f', floor: '#140818' },
    'Matrix': { top: '#010a03', hor: '#0f5f2a', sunT: '#d4ff6a', sunB: '#1fc35a', grid: '#39ff88', mount: '#06220f', floor: '#010603' },
    'Ice': { top: '#020b1f', hor: '#3a6bff', sunT: '#ffffff', sunB: '#7ad7ff', grid: '#8fd3ff', mount: '#0b1d47', floor: '#020814' },
  };
  A.register({
    animated: true,
    id: 'synthwave', name: 'Synthwave', category: 'Abstract', blurb: 'Retro sun over a neon grid',
    fx: { grain: 0.2, vignette: 0.3 },
    params: [
      P.select('set', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SYNTH_SETS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('sun', 'Sun size', 0.12, 0.45, 0.28),
      P.range('grid', 'Grid density', 0.5, 3, 1.2),
      P.range('mount', 'Mountains', 0, 0.35, 0.16),
      P.toggle('stripes', 'Striped sun', true),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const s = SYNTH_SETS[rng.or(p.set, rng.pick(Object.keys(SYNTH_SETS)), p.set)];
      await t.shade(SYNTH_FS, {
        uSkyTop: f(s.top), uSkyHor: f(s.hor), uSunTop: f(s.sunT), uSunBot: f(s.sunB), uGrid: f(s.grid), uMount: f(s.mount), uFloor: f(s.floor),
        uHor: rng.range(-0.12, -0.02), uSunR: p.sun, uGridDen: p.grid, uMountH: p.mount, uStripes: p.stripes ? 1 : 0,
      });
    },
  });

  /* ============================ SILK ============================ */
  const SILK_FS = `
uniform vec3 uC0, uC1, uC2, uC3, uLight;
uniform float uFreq, uFolds, uSheen, uAngle;
// smooth folded height field: a few long waves, gently warped
float hgt(vec2 p){
  float w = p.y + 0.35 * uFolds * sin(p.x * 0.8 + uSeed.x * 6. + uTime * 0.5) + 0.25 * uFolds * sin(p.x * 1.7 + p.y * 0.5 + uSeed.y * 6. - uTime * 0.35);
  float h = sin(w * uFreq * 1.6) * 0.5;
  h += sin(w * uFreq * 0.9 + p.x * 0.6 + uSeed.z * 6.) * 0.35;
  h += sin(p.x * 0.5 - p.y * 0.3 + uSeed.w * 6.) * 0.25 * uFolds;
  h += sin(w * uFreq * 3.1 + p.x * 1.3) * 0.12;
  return h;
}
vec3 ramp(float t){
  t = clamp(t, 0., 1.) * 3.;
  return t < 1. ? mix(uC0, uC1, smoothstep(0., 1., t)) : t < 2. ? mix(uC1, uC2, smoothstep(1., 2., t)) : mix(uC2, uC3, smoothstep(2., 3., t));
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float ca = cos(uAngle), sa = sin(uAngle);
  vec2 p = mat2(ca, sa, -sa, ca) * uv * 5.;
  float e = 0.002;
  float h0 = hgt(p);
  float hx = (hgt(p + vec2(e, 0.)) - h0) / e, hy = (hgt(p + vec2(0., e)) - h0) / e;
  vec3 n = normalize(vec3(-hx * 0.8, -hy * 0.8, 1.));
  vec3 L = normalize(uLight);
  vec3 V = vec3(0., 0., 1.);
  float dif = clamp(dot(n, L), 0., 1.);
  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(n, H), 0., 1.), 60.) * uSheen;
  float sheen = pow(1. - clamp(dot(n, V), 0., 1.), 2.) * uSheen;
  float t = 0.5 + 0.42 * (uv.y * 0.9 + uv.x * 0.25) + h0 * 0.18;
  vec3 base = ramp(t);
  vec3 col = base * (0.25 + 0.95 * dif) + vec3(1.) * spec * 0.6 + ramp(t + 0.25) * sheen * 0.5;
  col *= 0.85 + 0.15 * h0;
  col = aces(col * 1.15);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const SILK_SETS = {
    'Pearl': ['#f2e9e4', '#c9ada7', '#9a8c98', '#e8d5c4'],
    'Ocean': ['#03045e', '#0077b6', '#48cae4', '#90e0ef'],
    'Ember': ['#370617', '#9d0208', '#e85d04', '#ffba08'],
    'Orchid': ['#3c096c', '#9d4edd', '#e0aaff', '#ff70a6'],
    'Forest': ['#081c15', '#2d6a4f', '#74c69d', '#d8f3dc'],
    'Gold': ['#1a1306', '#7a5a14', '#d4a72c', '#fff1c1'],
    'Mono': ['#0d0d0d', '#4a4a4a', '#bdbdbd', '#f5f5f5'],
    'Candy': ['#ff99c8', '#fcf6bd', '#a9def9', '#e4c1f9'],
  };
  A.register({
    animated: true,
    id: 'silk', name: 'Silk', category: 'Abstract', blurb: 'Flowing folds of shimmering fabric',
    fx: { grain: 0.08, vignette: 0.2 },
    params: [
      P.select('set', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SILK_SETS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('freq', 'Folds', 0.4, 3, 1.2),
      P.range('folds', 'Waviness', 0.2, 2.5, 1.2),
      P.range('sheen', 'Sheen', 0, 1.5, 0.8),
      P.range('angle', 'Angle', -1.6, 1.6, 0.35),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const s = SILK_SETS[rng.or(p.set, rng.pick(Object.keys(SILK_SETS)), p.set)].map(f);
      await t.shade(SILK_FS, { uC0: s[0], uC1: s[1], uC2: s[2], uC3: s[3], uLight: [rng.range(-0.8, 0.8), rng.range(0.2, 0.9), 0.6], uFreq: p.freq, uFolds: p.folds, uSheen: p.sheen, uAngle: p.angle });
    },
  });

  /* ============================ FRACTAL ============================ */
  const FRACTAL_FS = `
uniform vec2 uC, uCenter;
uniform float uZoom, uRot, uIter, uGlow;
uniform vec3 uA, uB, uCc, uD, uBg;
vec3 cosPal(float t){ return uA + uB * cos(6.28318 * (uCc * t + uD)); }
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec3 acc = vec3(0.);
  for (int s = 0; s < 4; s++){ // 2x2 supersampling for crisp detail
    vec2 o = vec2(float(s % 2), float(s / 2)) * 0.5 - 0.25;
    vec2 uv = (fc + o - 0.5 * uRes) / uRes.y;
    float ca = cos(uRot), sa = sin(uRot);
    vec2 z = mat2(ca, sa, -sa, ca) * uv / uZoom + uCenter;
    vec2 dz = vec2(1., 0.);
    float trap = 1e9;
    float n = 0.;
    float m2 = 0.;
    for (int i = 0; i < 600; i++){
      if (float(i) >= uIter) break;
      dz = 2. * vec2(z.x * dz.x - z.y * dz.y, z.x * dz.y + z.y * dz.x);
      z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) + uC + 0.004 * vec2(sin(uTime * 0.21), cos(uTime * 0.17) - 1.);
      m2 = dot(z, z);
      trap = min(trap, abs(z.y) + 0.5 * abs(z.x - 0.3));
      if (m2 > 1e4) break;
      n += 1.;
    }
    vec3 col;
    if (n >= uIter) col = uBg * 0.6 + cosPal(trap * 0.5) * 0.15;
    else {
      float sn = n - log2(log2(m2)) + 4.;
      float de = 0.5 * sqrt(m2 / dot(dz, dz)) * log(m2) * uZoom;
      float t = sn * 0.025;
      col = cosPal(t);
      col *= 0.35 + 0.65 * smoothstep(0., 0.012, de);
      col = mix(uBg, col, clamp(sn / 22., 0., 1.));
      col += cosPal(t + 0.3) * exp(-trap * 6.) * uGlow * 0.5;
    }
    acc += col;
  }
  vec3 col = acc * 0.25;
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const JULIAS = [[-0.8, 0.156], [-0.7269, 0.1889], [0.285, 0.01], [-0.4, 0.6], [-0.70176, -0.3842], [-0.835, -0.2321], [0.355, 0.355], [-0.54, 0.54], [0.37, 0.1], [-0.75, 0.11]];
  const COSPALS = {
    'Sunrise': [[0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [1, 1, 1], [0, 0.1, 0.2], '#05030a'],
    'Ocean': [[0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [1, 1, 0.5], [0.8, 0.9, 0.3], '#020814'],
    'Fire': [[0.5, 0.3, 0.2], [0.5, 0.4, 0.3], [1, 1, 1], [0, 0.15, 0.25], '#0a0302'],
    'Electric': [[0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [2, 1, 0], [0.5, 0.2, 0.25], '#04020c'],
    'Pastel': [[0.8, 0.7, 0.75], [0.2, 0.25, 0.2], [1, 1, 1], [0, 0.33, 0.67], '#2a2430'],
    'Gold': [[0.6, 0.45, 0.25], [0.4, 0.35, 0.25], [1, 1, 1], [0, 0.05, 0.12], '#080604'],
  };
  A.register({
    animated: true,
    id: 'fractal', name: 'Fractal Bloom', category: 'Abstract', blurb: 'Infinite mathematical filigree',
    fx: { grain: 0.06, vignette: 0.3 },
    params: [
      P.select('pal', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(COSPALS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('zoom', 'Zoom', 0.3, 3, 0.75),
      P.range('detail', 'Detail', 80, 600, 260, 10),
      P.range('glow', 'Glow', 0, 1.5, 0.6),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const c = rng.pick(JULIAS);
      const cp = COSPALS[rng.or(p.pal, rng.pick(Object.keys(COSPALS)), p.pal)];
      await t.shade(FRACTAL_FS, {
        uC: [c[0] + rng.range(-0.004, 0.004), c[1] + rng.range(-0.004, 0.004)], uCenter: [rng.range(-0.25, 0.25), rng.range(-0.15, 0.15)],
        uZoom: p.zoom * rng.range(0.85, 1.3), uRot: rng.range(-0.6, 0.6), uIter: p.detail, uGlow: p.glow,
        uA: cp[0], uB: cp[1], uCc: cp[2], uD: cp[3].map((v) => v + rng.range(-0.08, 0.08)), uBg: f(cp[4]),
      }, { tile: 512 });
    },
  });

  /* ============================ CIRCLE PACKING ============================ */
  A.register({
    id: 'circles', name: 'Circle Packing', category: 'Abstract', blurb: 'Bubbles that never touch',
    fx: { grain: 0.15, vignette: 0.1 },
    params: [
      P.palette(),
      P.range('count', 'Circles', 100, 2500, 900, 50),
      P.range('max', 'Largest', 0.05, 0.4, 0.18),
      P.range('gap', 'Gap', 0, 1, 0.3),
      P.select('fill', 'Fill', [{ value: 'auto', label: 'Mixed' }, { value: 'solid', label: 'Solid' }, { value: 'rings', label: 'Rings' }, { value: 'outline', label: 'Outline' }], 'auto'),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const pal = A.getPalette(p.palette, rng);
      fillBg(ctx, t, pal.bg);
      const maxR = u * p.max * 0.5, minR = u * 0.003;
      const gap = u * 0.004 * p.gap + 0.5;
      const cell = maxR * 2;
      const grid = new Map();
      const key = (i, j) => i * 100003 + j;
      const circles = [];
      const attempts = p.count * 30;
      for (let a = 0; a < attempts && circles.length < p.count; a++) {
        const x = rng.random() * w, y = rng.random() * h;
        const gi = Math.floor(x / cell), gj = Math.floor(y / cell);
        let r = Math.min(maxR * Math.pow(rng.random(), 0.6) + minR, maxR);
        let ok = true;
        for (let di = -1; di <= 1 && ok; di++) for (let dj = -1; dj <= 1 && ok; dj++) {
          const arr = grid.get(key(gi + di, gj + dj)); if (!arr) continue;
          for (const c of arr) {
            const d = Math.hypot(c.x - x, c.y - y) - c.r - gap;
            if (d < minR) { ok = false; break; }
            if (d < r) r = d;
          }
        }
        if (!ok || r < minR) continue;
        const c = { x, y, r };
        circles.push(c);
        const k = key(gi, gj); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
        if (a % 4000 === 0) await t.job.yield();
      }
      const inks = pal.inks;
      ctx.lineCap = 'round';
      for (const c of circles) {
        const col = rng.pick(inks);
        const mode = rng.or(p.fill, rng.weighted([['solid', 4], ['rings', 2], ['outline', 1]]), p.fill);
        if (mode === 'solid') {
          const g = ctx.createRadialGradient(c.x - c.r * 0.3, c.y - c.r * 0.3, c.r * 0.1, c.x, c.y, c.r);
          g.addColorStop(0, C.rgba(C.lerp(col, [255, 255, 255], 0.18))); g.addColorStop(1, C.rgba(col));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill();
        } else if (mode === 'rings') {
          const n = Math.max(1, Math.round(c.r / (u * 0.008)));
          for (let i = n; i >= 1; i--) { ctx.fillStyle = C.rgba(i % 2 ? col : rng.pick(inks.concat([pal.bg]))); ctx.beginPath(); ctx.arc(c.x, c.y, (c.r * i) / n, 0, TAU); ctx.fill(); }
        } else {
          ctx.strokeStyle = C.rgba(col); ctx.lineWidth = Math.max(1, c.r * 0.12);
          ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(0.1, c.r - ctx.lineWidth / 2), 0, TAU); ctx.stroke();
        }
      }
      A.draw.paper(ctx, t, 0.5);
    },
  });
})();
