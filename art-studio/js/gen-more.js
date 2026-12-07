/* Aether — more styles: lightning storm, geode, hyperspace */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const f = (hex) => C.f(C.hex(hex));

  /* ============================ LIGHTNING STORM ============================ */
  const STORM_FS = `
uniform vec3 uCloud, uFlash, uGlowCol;
uniform vec2 uB0, uB1, uB2;   // where bolts leave the clouds (uv), z unused
uniform float uNB, uHor, uSea, uRain, uDark, uFlashAmt;
vec3 skyAt(vec2 uv){
  float y = uv.y - uHor;
  vec2 p = uv * vec2(1.6, 3.) + uSeed.xy * 20.;
  float cl = fbm(p + vec2(fbm(p * 0.8, 4), fbm(p * 0.8 + 3.3, 4)) * 1.2, 7);
  float base = smoothstep(-0.35, 0.45, cl);
  vec3 col = mix(uCloud * 0.35, uCloud, base) * (0.5 + 0.5 * smoothstep(-0.1, 0.6, y)) * uDark;
  // clouds lit from inside by each bolt
  float L = 0.;
  if (uNB > 0.5) L += exp(-length((uv - uB0) * vec2(1., 1.6)) * 4.5);
  if (uNB > 1.5) L += exp(-length((uv - uB1) * vec2(1., 1.6)) * 4.5) * 0.8;
  if (uNB > 2.5) L += exp(-length((uv - uB2) * vec2(1., 1.6)) * 4.5) * 0.6;
  col += uFlash * L * (0.25 + 0.9 * base) * 1.1 * uFlashAmt;
  col += uGlowCol * exp(-abs(y) * 9.) * 0.12;
  return col;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  uv.y += 0.5;              // 0 at the bottom edge, 1 at the top
  vec3 col;
  if (uv.y >= uHor) col = skyAt(uv);
  else if (uSea > 0.5) {
    float d = uHor - uv.y;
    vec2 r = vec2(uv.x + 0.006 * gnoise(vec2(uv.x * 10., d * 160.)), uHor + d * 1.3);
    col = skyAt(r) * 0.45 + uCloud * 0.03;
  } else col = uCloud * 0.04 + skyAt(vec2(uv.x, uHor + 0.01)) * 0.12 * exp(-(uHor - uv.y) * 6.);
  // rain streaks
  float sl = 0.25;
  vec2 rp = vec2((uv.x + uv.y * sl) * 260., uv.y * 9.);
  float streak = smoothstep(0.82, 1., gnoise(rp + uSeed.zw * 50.) * 0.5 + 0.5 + gnoise(rp * vec2(1., 0.3)) * 0.4);
  col += vec3(0.7, 0.75, 0.85) * streak * 0.08 * uRain;
  col = 1. - exp(-col * 1.4);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  function bolt(rng, x0, y0, x1, y1, rough, depth) {
    let pts = [[x0, y0], [x1, y1]];
    let disp = Math.hypot(x1 - x0, y1 - y0) * 0.22 * rough;
    for (let it = 0; it < depth; it++) {
      const np = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        np.push(a, [(a[0] + b[0]) / 2 + rng.gauss(0, disp), (a[1] + b[1]) / 2 + rng.gauss(0, disp * 0.25)]);
      }
      np.push(pts[pts.length - 1]);
      pts = np; disp *= 0.55;
    }
    return pts;
  }
  function strokeBolt(ctx, pts, width, core, glow) {
    const pass = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke(); };
    pass(width * 14, C.rgba(glow, 0.05));
    pass(width * 6, C.rgba(glow, 0.12));
    pass(width * 2.2, C.rgba(glow, 0.45));
    pass(width, C.rgba(core, 1));
  }
  const STORMS = {
    'Violet night': { cloud: '#3a3550', flash: '#c9b8ff', glow: '#8a6cff' },
    'Steel blue': { cloud: '#2f3a4a', flash: '#cfe3ff', glow: '#6aa8ff' },
    'Sunset storm': { cloud: '#4a3036', flash: '#ffd7b0', glow: '#ff8a5c' },
    'Green sky': { cloud: '#2c3a34', flash: '#e0ffe8', glow: '#7affb0' },
  };
  A.register({
    animated: true,
    id: 'storm', name: 'Lightning Storm', category: 'Nature', blurb: 'Thunderbolts tearing through the night',
    fx: { grain: 0.15, vignette: 0.35, glow: 0.35 },
    params: [
      P.select('look', 'Sky', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(STORMS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('bolts', 'Bolts', 1, 3, 1, 1),
      P.range('branches', 'Branches', 0, 1, 0.6),
      P.range('rain', 'Rain', 0, 1.5, 0.7),
      P.toggle('sea', 'Over the sea', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = STORMS[rng.or(p.look, rng.pick(Object.keys(STORMS)), p.look)];
      const hor = rng.range(0.22, 0.32);
      const cloudBase = rng.range(0.62, 0.75);
      // bolts: from the cloud base down to the horizon, in uv (y up, 0..1 of height) then pixels
      const xs = [];
      for (let i = 0; i < 3; i++) xs.push(rng.range(-0.4, 0.4) * t.aspect);
      const tops = xs.map((x) => [x + rng.range(-0.05, 0.05), cloudBase + rng.range(-0.03, 0.05)]);
      // in live mode the bolts strike, flicker and fade every couple of seconds
      let flash = 1;
      if (t.time) {
        const period = 2.6, ph = t.time % period, k = Math.floor(t.time / period);
        flash = ph < 0.08 ? 1 : ph < 0.16 ? 0.3 : ph < 0.24 ? 0.9 : Math.exp(-(ph - 0.24) * 7);
        if ((k * 7919) % 5 === 3) flash *= 0.25;
      }
      await t.shade(STORM_FS, {
        uCloud: f(lk.cloud), uFlash: f(lk.flash), uGlowCol: f(lk.glow), uB0: tops[0], uB1: tops[1], uB2: tops[2],
        uNB: p.bolts, uHor: hor, uSea: p.sea ? 1 : 0, uRain: p.rain, uDark: 1, uFlashAmt: 0.15 + 0.85 * flash,
      });
      const toPx = (x, y) => [w / 2 + x * h, h - y * h];
      const flashC = C.hex(lk.flash), glow = C.hex(lk.glow);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = flash;
      const drawn = [];
      for (let b = 0; b < p.bolts; b++) {
        const [x0, y0] = toPx(tops[b][0], tops[b][1]);
        const [x1, y1] = toPx(tops[b][0] + rng.range(-0.15, 0.15), hor - (p.sea ? 0 : 0.01));
        const main = bolt(rng, x0, y0, x1, y1, 1, 8);
        const wid = u * 0.0026 * (b === 0 ? 1 : 0.75);
        strokeBolt(ctx, main, wid, [255, 255, 255], glow);
        drawn.push([main, wid]);
        // branches split off and fade
        const nbr = Math.round(p.branches * 6);
        for (let k = 0; k < nbr; k++) {
          const si = rng.int(5, Math.floor(main.length * 0.7));
          const s = main[si];
          const len = u * rng.range(0.06, 0.2);
          const ang = Math.PI / 2 + rng.sign() * rng.range(0.4, 1.1);
          const br = bolt(rng, s[0], s[1], s[0] + Math.cos(ang) * len, s[1] + Math.sin(ang) * len, 1.2, 6);
          strokeBolt(ctx, br, wid * 0.45, flashC, glow);
          drawn.push([br, wid * 0.45]);
        }
      }
      // reflection on the water
      if (p.sea) {
        const hy = h - hor * h;
        ctx.save(); ctx.beginPath(); ctx.rect(0, hy, w, h - hy); ctx.clip();
        ctx.globalAlpha = 0.35 * flash;
        for (const [pts, wd] of drawn) {
          const refl = pts.map(([x, y]) => [x + Math.sin(y * 0.05) * u * 0.003, hy + (hy - y) * 0.9]);
          strokeBolt(ctx, refl, wd, flashC, glow);
        }
        ctx.restore();
      }
      ctx.restore();
      // land silhouette if not sea
      if (!p.sea) {
        const hy = h - hor * h;
        const ridge = A.ridge(t, hy, u * 0.05, 0.6);
        ctx.fillStyle = '#05060a';
        ctx.beginPath(); A.draw.smoothPath(ctx, ridge, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      }
    },
  });

  /* ============================ GEODE ============================ */
  const GEODE_FS = `
uniform vec3 uC0, uC1, uC2, uC3, uCrystal, uRock, uBg;
uniform float uBands, uCore, uSize, uWarp;
uniform vec2 uC;
vec3 ramp(float t){
  t = fract(t) * 4.;
  vec3 a = t < 1. ? uC0 : t < 2. ? uC1 : t < 3. ? uC2 : uC3;
  vec3 b = t < 1. ? uC1 : t < 2. ? uC2 : t < 3. ? uC3 : uC0;
  return mix(a, b, smoothstep(0.2, 0.8, fract(t)));
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec2 q = (uv - uC) / uSize;
  float ang = atan(q.y, q.x);
  // irregular outline: radius perturbed around the circle
  float shape = 1. + 0.18 * uWarp * gnoise(vec2(cos(ang), sin(ang)) * 1.6 + uSeed.xy * 9.) + 0.06 * gnoise(vec2(cos(ang), sin(ang)) * 5. + 3.);
  float d = length(q) / shape;
  vec3 col = uBg * (0.85 + 0.15 * fbm(uv * 3., 4));
  float px = 1.5 / (uRes.y * uSize);
  if (d < 1.05) {
    // rough rind
    vec3 rind = uRock * (0.6 + 0.5 * fbm(q * 18., 4));
    col = mix(col, rind, smoothstep(1.05, 1.05 - px * 2., d));
    if (d < 0.97) {
      // agate bands follow the outline inward, wobbling
      float w = d + 0.035 * uWarp * fbm(q * 6. + uSeed.zw * 5., 5);
      float t = w * uBands + 2.2 * uWarp * fbm(q * 1.4 + uSeed.yx * 7., 4);
      t += 0.45 * sin(t * 0.63 + uSeed.z * 6.);   // uneven band widths
      vec3 band = ramp(t * 0.25 + uSeed.x);
      band *= 0.8 + 0.25 * smoothstep(0.1, 0.5, fract(t));
      float line = smoothstep(0.06, 0.0, abs(fract(t) - 0.5) - 0.42);
      band = mix(band, vec3(0.95, 0.94, 0.92), line * 0.55);
      band += 0.04 * fbm(q * 40., 3);
      col = mix(col, band, smoothstep(0.97, 0.97 - px * 2., d));
      // crystal-lined hollow
      if (w < uCore) {
        vec2 g = q * 14.;
        vec2 i = floor(g), fr = fract(g);
        float d1 = 9., d2 = 9.; vec2 id = vec2(0.);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
          vec2 o = vec2(x, y) + hash22(i + vec2(x, y) + uSeed.xy * 7.);
          float dd = length(o - fr);
          if (dd < d1) { d2 = d1; d1 = dd; id = i + vec2(x, y); } else if (dd < d2) d2 = dd;
        }
        float facet = hash12(id);
        vec3 cr = uCrystal * (0.55 + 0.6 * facet);
        cr += vec3(1.) * pow(facet, 12.) * 0.9;                // glints
        cr *= 0.75 + 0.35 * smoothstep(0.0, 0.08, d2 - d1);     // facet edges
        float depth = smoothstep(uCore, uCore * 0.3, w);        // deeper = darker
        cr *= 1. - depth * 0.55;
        float rim = smoothstep(uCore, uCore - 0.04, w);
        col = mix(col, cr, rim);
        col = mix(col, vec3(0.97), smoothstep(0.02, 0., abs(w - uCore + 0.02)) * 0.5); // quartz lining
      }
    }
  }
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const GEODES = {
    'Amethyst': { bands: ['#4a2a6a', '#b9a3d6', '#e8e0f0', '#7a5aa0'], crystal: '#9a5cd6', rock: '#5a4a42' },
    'Blue agate': { bands: ['#1d3c6e', '#7fa8d8', '#e6eef7', '#3a6aa8'], crystal: '#bcd8f2', rock: '#4a4a4a' },
    'Fire agate': { bands: ['#7a1f10', '#e0703a', '#f6d2a8', '#b84418'], crystal: '#f2c27a', rock: '#4a3020' },
    'Emerald': { bands: ['#0f4a32', '#5fbf8f', '#d8f2e4', '#1f7a52'], crystal: '#3ad18a', rock: '#3a3a32' },
    'Rose': { bands: ['#7a2a4a', '#e8a0b8', '#fbe8ee', '#b8507a'], crystal: '#f2b8cc', rock: '#5a4848' },
    'Onyx': { bands: ['#111111', '#8a8a8a', '#f2f2f0', '#3a3a3a'], crystal: '#d8d8d8', rock: '#2a2622' },
  };
  A.register({
    id: 'geode', name: 'Geode', category: 'Abstract', blurb: 'Banded agate with a crystal heart',
    fx: { grain: 0.1, vignette: 0.3, glow: 0.15 },
    params: [
      P.select('look', 'Stone', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(GEODES).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('bands', 'Bands', 6, 40, 18, 1),
      P.range('core', 'Crystal hollow', 0, 0.7, 0.35),
      P.range('size', 'Size', 0.4, 1.6, 1.15),
      P.range('warp', 'Irregular', 0, 1.5, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const g = GEODES[rng.or(p.look, rng.pick(Object.keys(GEODES)), p.look)];
      const b = g.bands.map(f);
      const bg = rng.pick([['#141416'], ['#1d1b19'], ['#e9e5df'], ['#0f1418']])[0];
      await t.shade(GEODE_FS, {
        uC0: b[0], uC1: b[1], uC2: b[2], uC3: b[3], uCrystal: f(g.crystal), uRock: f(g.rock), uBg: f(bg),
        uBands: p.bands, uCore: p.core, uSize: p.size * 0.45, uWarp: p.warp, uC: [rng.range(-0.1, 0.1) * t.aspect, rng.range(-0.05, 0.05)],
      });
    },
  });

  /* ============================ HYPERSPACE ============================ */
  const WARP_FS = `
uniform vec3 uA, uB, uCore;
uniform float uSpeed, uDensity, uTwist;
uniform vec2 uC;
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y - uC;
  float r = length(uv);
  float a = atan(uv.y, uv.x) + uTwist * r;
  vec3 col = vec3(0.);
  for (int L = 0; L < 3; L++){
    float fl = float(L);
    float N = 260. + fl * 220.;
    float sector = mod(floor((a / TAU + 0.5) * N), N);   // wraps cleanly where the angle wraps
    vec3 h = hash32(vec2(sector, fl * 17. + uSeed.x * 40.));
    if (h.x > uDensity) continue;
    float start = 0.05 + fract(h.y + uTime * uSpeed * (0.15 + 0.3 * h.z)) * 0.9;
    float len = (0.05 + 0.6 * h.z) * uSpeed;
    float inStreak = smoothstep(start, start + 0.02, r) * smoothstep(start + len, start + len * 0.6, r);
    float across = abs(fract((a / TAU + 0.5) * N) - 0.5) * 2.;
    float thin = smoothstep(1., 0.15, across) * (0.4 + 0.6 * r);
    vec3 c = mix(uA, uB, h.y);
    col += c * inStreak * thin * (0.5 + 1.2 * h.z) * (1.2 - fl * 0.3);
  }
  col += uCore * exp(-r * 9.) * 1.5 + uA * exp(-r * 3.) * 0.25;
  col = 1. - exp(-col * 1.5);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const WARPS = { 'Blue': ['#7ab8ff', '#ffffff', '#dbe9ff'], 'Violet': ['#b18aff', '#ff8ad8', '#f2e0ff'], 'Gold': ['#ffd27a', '#ffffff', '#fff1d0'], 'Emerald': ['#5affb0', '#c8fff0', '#e0fff4'], 'Red giant': ['#ff6a4a', '#ffd0a0', '#ffe6d6'] };
  A.register({
    animated: true,
    id: 'warp', name: 'Hyperspace', category: 'Space', blurb: 'Stars stretched into light at warp speed',
    fx: { grain: 0.08, vignette: 0.45, glow: 0.4 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(WARPS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('speed', 'Speed', 0.3, 2, 1),
      P.range('density', 'Density', 0.1, 0.9, 0.45),
      P.range('twist', 'Twist', -3, 3, 0),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const c = WARPS[rng.or(p.look, rng.pick(Object.keys(WARPS)), p.look)].map(f);
      await t.shade(WARP_FS, { uA: c[0], uB: c[1], uCore: c[2], uSpeed: p.speed, uDensity: p.density, uTwist: p.twist, uC: [rng.range(-0.15, 0.15), rng.range(-0.08, 0.08)] });
    },
  });
})();

/* ============================ GLOSSY SHAPES ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const BLOB_FS = `
uniform vec4 uB0, uB1, uB2, uB3, uB4, uB5;
uniform float uN, uSmooth, uMat, uWobble;
uniform vec3 uBgA, uBgB, uTint, uTint2;
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
vec3 bpos(vec4 b, float i){ return b.xyz + 0.12 * vec3(sin(uTime * 0.5 + i * 1.7), cos(uTime * 0.4 + i * 2.3), sin(uTime * 0.3 + i)); }
float map(vec3 p){
  float d = length(p - bpos(uB0, 0.)) - uB0.w;
  if (uN > 1.5) d = smin(d, length(p - bpos(uB1, 1.)) - uB1.w, uSmooth);
  if (uN > 2.5) d = smin(d, length(p - bpos(uB2, 2.)) - uB2.w, uSmooth);
  if (uN > 3.5) d = smin(d, length(p - bpos(uB3, 3.)) - uB3.w, uSmooth);
  if (uN > 4.5) d = smin(d, length(p - bpos(uB4, 4.)) - uB4.w, uSmooth);
  if (uN > 5.5) d = smin(d, length(p - bpos(uB5, 5.)) - uB5.w, uSmooth);
  d += uWobble * 0.05 * gnoise3(p * 2.2 + uSeed.xyz * 9. + vec3(0., 0., uTime * 0.2));
  return d;
}
vec3 calcN(vec3 p){ vec2 e = vec2(0.0015, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
vec3 env(vec3 d){
  // a studio with a dark floor and bright sky: gives chrome its contrast
  vec3 c = mix(uBgB * 0.25, mix(uBgB, uBgA * 1.15, smoothstep(0., 0.7, d.y)), smoothstep(-0.12, 0.02, d.y));
  // soft studio light panels give glossy highlights
  c += vec3(1.) * smoothstep(0.82, 0.9, dot(d, normalize(vec3(-0.6, 0.7, 0.4)))) * 1.6;
  c += vec3(1.) * smoothstep(0.9, 0.95, dot(d, normalize(vec3(0.8, 0.2, 0.5)))) * 0.8;
  c += uTint2 * smoothstep(0.6, 1., dot(d, normalize(vec3(0.3, -0.8, 0.4)))) * 0.5;
  return c;
}
vec3 iri(float t){ return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0., 0.33, 0.67))); }
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(0., 0., 4.2);
  vec3 rd = normalize(vec3(uv, -1.7));
  // background: soft radial studio gradient with a shadow pool
  float vg = length(uv * vec2(0.8, 1.));
  vec3 col = mix(uBgA, uBgB, smoothstep(0., 1.1, vg + uv.y * 0.3));
  float t = 0.;
  bool hit = false;
  float pxA = 1.7 / uRes.y;          // angular size of a pixel
  float minR = 1e9, tMin = 0.;
  for (int i = 0; i < 140; i++){
    vec3 p = ro + rd * t;
    float d = map(p);
    if (d / t < minR) { minR = d / t; tMin = t; }
    if (d < 0.0006) { hit = true; break; }
    t += d * 0.9;
    if (t > 9.) break;
  }
  // contact shadow behind the shapes
  col *= 1. - 0.22 * exp(-pow(length(uv - vec2(0.05, -0.08)), 2.) * 3.);
  float cover = hit ? 1. : 1. - smoothstep(0., pxA * 1.2, minR);
  if (!hit) t = tMin;
  if (cover > 0.) {
    vec3 p = ro + rd * t;
    vec3 n = calcN(p);
    vec3 v = -rd;
    float fres = pow(1. - max(dot(n, v), 0.), 3.);
    vec3 r = reflect(rd, n);
    vec3 L = normalize(vec3(-0.5, 0.8, 0.6));
    float dif = clamp(dot(n, L), 0., 1.);
    float spec = pow(max(dot(r, L), 0.), 40.);
    vec3 c;
    if (uMat < 0.5) {        // chrome
      c = env(r) * mix(vec3(0.85), uTint, 0.35);
    } else if (uMat < 1.5) { // pearl / iridescent
      vec3 base = mix(uTint, vec3(1.), 0.45);
      c = base * (0.45 + 0.6 * dif) + iri(fres * 1.6 + dot(n, vec3(0.3, 0.5, 0.2))) * 0.35 * (0.4 + fres) + env(r) * 0.25 * fres + spec * 0.6;
    } else if (uMat < 2.5) { // glass
      vec3 rf = refract(rd, n, 0.72);
      vec3 behind = env(rf * vec3(1., -1., 1.)) * mix(vec3(1.), uTint, 0.6);
      c = mix(behind, env(r), 0.12 + 0.88 * fres) + spec * 1.2;
      c *= 1. - 0.35 * pow(fres, 0.6) * (1. - fres);
    } else {                 // soft clay
      vec3 base = uTint;
      float ao = clamp(map(p + n * 0.15) / 0.15, 0., 1.);
      c = base * (0.35 + 0.75 * dif) * (0.6 + 0.4 * ao) + base * uTint2 * 0.2 * (1. - dif) + spec * 0.12 + fres * 0.15;
    }
    col = mix(col, aces(c * 1.05), cover);
  }
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const BLOB_LOOKS = {
    'Peach studio': { a: '#f6e7dd', b: '#d9a99a', tint: '#ffb79e', tint2: '#8a7cff' },
    'Midnight': { a: '#1a1d3a', b: '#06070f', tint: '#7aa2ff', tint2: '#ff6ad5' },
    'Mint': { a: '#e6f5ef', b: '#9ccfc0', tint: '#7ee0c3', tint2: '#ffd27a' },
    'Lilac': { a: '#efe8fb', b: '#b9a6e0', tint: '#c9a8ff', tint2: '#6ae0ff' },
    'Sunset': { a: '#ffcf9e', b: '#d1497a', tint: '#ff8a5c', tint2: '#5a2a8a' },
    'Graphite': { a: '#4a4d55', b: '#15161a', tint: '#c8ccd6', tint2: '#ff9a5c' },
  };
  A.register({
    animated: true,
    id: 'blobs', name: 'Glossy Shapes', category: 'Abstract', blurb: 'Soft 3D forms in a studio light',
    fx: { grain: 0.1, vignette: 0.15 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BLOB_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.select('mat', 'Material', [{ value: 'auto', label: 'Surprise me' }, { value: 'chrome', label: 'Chrome' }, { value: 'pearl', label: 'Pearl' }, { value: 'glass', label: 'Glass' }, { value: 'clay', label: 'Clay' }], 'auto'),
      P.range('count', 'Shapes', 1, 6, 4, 1),
      P.range('blend', 'Melt together', 0.05, 0.9, 0.45),
      P.range('wobble', 'Wobble', 0, 2, 0.6),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = BLOB_LOOKS[rng.or(p.look, rng.pick(Object.keys(BLOB_LOOKS)), p.look)];
      const mat = rng.or(p.mat, rng.pick(['chrome', 'pearl', 'glass', 'clay', 'pearl']), p.mat);
      const ar = t.aspect;
      const blobs = [];
      for (let i = 0; i < 6; i++) blobs.push([rng.range(-1.1, 1.1) * Math.min(ar, 1.8) * 0.8, rng.range(-0.7, 0.7), rng.range(-0.6, 0.6), rng.range(0.32, 0.72)]);
      await t.shade(BLOB_FS, {
        uB0: blobs[0], uB1: blobs[1], uB2: blobs[2], uB3: blobs[3], uB4: blobs[4], uB5: blobs[5], uN: p.count, uSmooth: p.blend, uWobble: p.wobble,
        uMat: { chrome: 0, pearl: 1, glass: 2, clay: 3 }[mat], uBgA: f(lk.a), uBgB: f(lk.b), uTint: f(lk.tint), uTint2: f(lk.tint2),
      }, { tile: 512 });
    },
  });
})();

/* ============================ WINTER CABIN ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const hex = C.hex;
  const WINTER = {
    'Moonlit': { sky: ['#050b1f', '#14254f', '#3b5a8f'], snow: '#dfe9f7', shade: '#7f97c2', tree: '#0f1d2e', glow: '#ffb35c', moon: true },
    'Twilight': { sky: ['#1b1f4a', '#6a4f8a', '#f0a38a'], snow: '#f3e9f2', shade: '#9a8ab8', tree: '#1d1a33', glow: '#ffbf6a', moon: false },
    'Aurora night': { sky: ['#020812', '#0a2430', '#145050'], snow: '#dff2f2', shade: '#6f9aa8', tree: '#071a1c', glow: '#ffb35c', moon: false, aurora: true },
    'Snowy day': { sky: ['#9fb8d6', '#cfdced', '#eef3f8'], snow: '#ffffff', shade: '#b8c8de', tree: '#2a3b3a', glow: '#ffd28a', moon: false, day: true },
  };
  function snowyPine(ctx, x, y, h, tree, snow) {
    const w = h * 0.36;
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const k0 = i / tiers, k1 = (i + 1.25) / tiers;
      const top = y - h + h * k0 * 0.85, bot = y - h + h * Math.min(1, k1) * 0.85;
      const half = w * (0.25 + 0.75 * (i + 1) / tiers) / 2;
      ctx.fillStyle = tree;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half, bot); ctx.lineTo(x - half, bot); ctx.closePath(); ctx.fill();
      // snow resting on each tier
      ctx.fillStyle = snow;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half * 0.55, top + (bot - top) * 0.55); ctx.quadraticCurveTo(x, top + (bot - top) * 0.75, x - half * 0.55, top + (bot - top) * 0.55); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, bot - (bot - top) * 0.04, half * 0.95, (bot - top) * 0.09, 0, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = tree; ctx.fillRect(x - w * 0.05, y - h * 0.15, w * 0.1, h * 0.15);
  }
  A.register({
    animated: true,
    id: 'cabin', name: 'Winter Cabin', category: 'Nature', blurb: 'A warm light in the snowy woods',
    fx: { grain: 0.15, vignette: 0.3, glow: 0.3 },
    params: [
      P.select('look', 'Time', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(WINTER).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('snow', 'Falling snow', 0, 2, 1),
      P.range('trees', 'Trees', 0.3, 1.6, 1),
      P.toggle('cabin', 'Cabin', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = WINTER[rng.or(p.look, rng.pick(Object.keys(WINTER)), p.look)];
      const sky = lk.sky.map(hex), snowC = hex(lk.snow), shade = hex(lk.shade), treeC = C.rgba(hex(lk.tree)), glow = hex(lk.glow);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h * 0.75, [[0, C.rgba(sky[0])], [0.6, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, h);
      if (!lk.day) for (let i = 0; i < 350 * t.aspect; i++) {
        ctx.fillStyle = `rgba(255,255,255,${rng.range(0.2, 0.9)})`;
        ctx.beginPath(); ctx.arc(rng.random() * w, Math.pow(rng.random(), 1.5) * h * 0.6, u * 0.0008 * (0.5 + Math.pow(rng.random(), 5) * 2.5), 0, TAU); ctx.fill();
      }
      if (lk.aurora) {
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 160; i++) {
          const x = (i / 160) * w, top = h * (0.12 + 0.12 * noise.n2(i * 0.03, 1.7)), len = h * (0.18 + 0.15 * noise.n2(i * 0.05, 4.2) + 0.1);
          const g = ctx.createLinearGradient(0, top, 0, top + len);
          g.addColorStop(0, 'rgba(150,80,255,0)'); g.addColorStop(0.6, 'rgba(60,255,170,0.10)'); g.addColorStop(1, 'rgba(60,255,170,0)');
          ctx.fillStyle = g; ctx.fillRect(x, top, w / 160 + 1, len);
        }
        ctx.restore();
      }
      if (lk.moon) {
        const mx = w * rng.range(0.15, 0.85), my = h * rng.range(0.12, 0.25), mr = u * 0.045;
        const mg = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 7); mg.addColorStop(0, 'rgba(220,230,255,0.3)'); mg.addColorStop(1, 'rgba(220,230,255,0)');
        ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f4f2e8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      }
      // snowy hills, far to near, each followed by a row of snowy pines
      const layers = 4;
      const cabinLayer = 2;
      let cabinSpot = null;
      for (let L = 0; L < layers; L++) {
        const k = L / (layers - 1);
        const base = h * (0.55 + 0.32 * k);
        const amp = u * (0.05 + 0.04 * k);
        const pts = [];
        for (let i = 0; i <= 120; i++) { const x = (i / 120) * w; pts.push([x, base - amp * (0.5 + noise.fbm2(x / u * (1.2 - k * 0.5) + L * 7.1, L, 3))]); }
        const hillCol = C.lerp(C.lerp(sky[2], shade, 0.6), snowC, 0.35 + 0.65 * k);
        const g = ctx.createLinearGradient(0, base - amp, 0, h);
        g.addColorStop(0, C.rgba(hillCol)); g.addColorStop(1, C.rgba(C.lerp(hillCol, shade, 0.35)));
        // trees behind the ridge line
        const tcol = C.rgba(C.lerp(hex(lk.tree), sky[2], 0.55 * (1 - k)));
        const scol = C.rgba(C.lerp(snowC, sky[2], 0.4 * (1 - k)));
        const cnt = Math.round((10 + 26 * (1 - k)) * t.aspect * p.trees);
        for (let i = 0; i < cnt; i++) {
          const idx = rng.int(0, 120); const [x, y] = pts[idx];
          if (cabinSpot && L >= cabinLayer && Math.abs(x - cabinSpot[0]) < u * (0.12 + 0.06 * (L - cabinLayer))) continue;
          snowyPine(ctx, x, y + amp * 0.15, u * (0.06 + 0.12 * k) * rng.range(0.7, 1.3), tcol, scol);
        }
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, h); pts.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        if (L === cabinLayer && p.cabin) {
          const idx = rng.int(30, 90);
          const [cx, cy] = pts[idx];
          cabinSpot = [cx, cy];
          const cw = u * 0.16, ch = cw * 0.55;
          const by = cy + amp * 0.35;
          // warm light spilling onto the snow
          const lg = ctx.createRadialGradient(cx, by, 0, cx, by, cw * 1.6);
          lg.addColorStop(0, C.rgba(glow, 0.35)); lg.addColorStop(1, C.rgba(glow, 0));
          ctx.fillStyle = lg; ctx.fillRect(cx - cw * 2, by - cw * 2, cw * 4, cw * 4);
          // walls and roof
          ctx.fillStyle = C.rgba(C.lerp(hex(lk.tree), [60, 35, 25], 0.5));
          ctx.fillRect(cx - cw / 2, by - ch, cw, ch);
          ctx.fillStyle = scol;
          ctx.beginPath(); ctx.moveTo(cx - cw * 0.62, by - ch); ctx.lineTo(cx, by - ch - cw * 0.42); ctx.lineTo(cx + cw * 0.62, by - ch); ctx.closePath(); ctx.fill();
          // chimney and smoke
          ctx.fillStyle = C.rgba(C.lerp(hex(lk.tree), [60, 35, 25], 0.5));
          ctx.fillRect(cx + cw * 0.18, by - ch - cw * 0.38, cw * 0.09, cw * 0.2);
          for (let s = 0; s < 9; s++) {
            const sx = cx + cw * 0.22 + Math.sin(s * 0.8) * cw * 0.08 * s * 0.4 + s * cw * 0.05, sy = by - ch - cw * 0.45 - s * cw * 0.12;
            ctx.fillStyle = `rgba(220,225,235,${0.18 - s * 0.017})`; ctx.beginPath(); ctx.arc(sx, sy, cw * (0.05 + s * 0.02), 0, TAU); ctx.fill();
          }
          // glowing windows and door
          ctx.fillStyle = C.rgba(glow);
          const ww = cw * 0.16;
          ctx.fillRect(cx - cw * 0.36, by - ch * 0.7, ww, ww); ctx.fillRect(cx + cw * 0.2, by - ch * 0.7, ww, ww);
          ctx.fillRect(cx - cw * 0.06, by - ch * 0.62, cw * 0.14, ch * 0.62);
          // snow piled at the front
          ctx.fillStyle = C.rgba(snowC);
          ctx.beginPath(); ctx.ellipse(cx, by + ch * 0.05, cw * 0.75, ch * 0.12, 0, 0, TAU); ctx.fill();
        }
        await t.job.yield();
      }
      // falling snow: small far flakes and a few large, soft near ones
      const nf = Math.round(700 * p.snow * t.aspect);
      for (let i = 0; i < nf; i++) {
        const near = rng.chance(0.06);
        const r = near ? u * rng.range(0.006, 0.014) : u * rng.range(0.0012, 0.004);
        const x0 = rng.random() * w, y0 = rng.random() * h;
        const fall = t.time * h * (near ? 0.12 : 0.045) * (0.7 + (i % 7) * 0.08);
        const y = ((y0 + fall) % (h + r * 2)) - r, x = x0 + Math.sin(t.time * 0.9 + i) * u * 0.006 * (t.time ? 1 : 0);
        if (near) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; }
        else ctx.fillStyle = `rgba(255,255,255,${rng.range(0.4, 0.9)})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
    },
  });
})();

/* ============================ VOLCANO ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const VOLC_FS = `
uniform vec3 uSkyTop, uSkyHor, uGlowCol, uLava;
uniform float uPlume, uLavaAmt, uEmbers, uConeX;
// mountain silhouette heights (in uv units, y up from bottom)
float cone(float x){
  float d = abs(x - uConeX);
  // concave stratovolcano profile: steep near the summit, flaring out at the base
  float h = 0.12 + 0.46 * exp(-d * 2.6) - 0.04 * d;
  float crater = smoothstep(0.05, 0.0, d) * 0.025;
  return h - crater + 0.03 * fbm(vec2(x * 7., 1.3) + uSeed.xy * 5., 5) * smoothstep(0., 0.3, d);
}
float ridgeBack(float x){ return 0.2 + 0.07 * fbm(vec2(x * 2.2, 4.1) + uSeed.zw * 5., 5); }
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float y = fc.y / uRes.y;          // 0 bottom .. 1 top
  float x = uv.x;
  // sky lit from below by the eruption
  vec3 col = mix(uSkyHor, uSkyTop, smoothstep(0.2, 1., y));
  float peak = cone(uConeX);
  vec2 vent = vec2(uConeX, peak);
  float dv = length(vec2(x, y) - vent);
  col += uGlowCol * exp(-dv * 3.) * 0.6;
  // ash plume: billowing column that rises, widens and spreads into an anvil
  float hy = max(y - peak, 0.);
  float lean = hy * hy * 0.5 * (uSeed.z - 0.5) * 2.;
  float width = 0.04 + hy * 0.55 + smoothstep(0.25, 0.45, hy) * 0.4;
  vec2 pp = vec2((x - uConeX - lean) / width, hy * 2.4);
  vec2 q = pp + 0.5 * vec2(fbm(pp * 1.3 + uSeed.xy * 4., 4), fbm(pp * 1.3 + 7.7, 4)) + vec2(0., -uTime * 0.1);
  float billow = fbm(q * vec2(2.2, 1.8) + uSeed.xy * 7., 7);
  float puffs = 1. - abs(fbm(q * 3.5 + 2.2, 5)) * 1.6;
  float plume = smoothstep(1.05, 0.35, abs(pp.x) + billow * 0.7 - puffs * 0.15) * smoothstep(0., 0.03, hy) * smoothstep(0.7, 0.45, hy) * uPlume;
  float lit = exp(-hy * 2.6) * (0.6 + 0.4 * smoothstep(0.4, -0.2, pp.x * (uSeed.w - 0.5)));
  vec3 ash = mix(vec3(0.06, 0.055, 0.06) * (0.7 + 0.8 * puffs), uGlowCol * (0.6 + 0.8 * puffs), lit * 0.85);
  ash += uLava * 0.25 * exp(-hy * 9.);
  col = mix(col, ash, clamp(plume * 1.1, 0., 0.97));
  // glow reflected on low clouds across the sky
  float cloud = smoothstep(0.1, 0.6, fbm(vec2(x * 1.4, y * 4.) + uSeed.zw * 3., 5)) * smoothstep(0.35, 0.65, y);
  col += uGlowCol * cloud * 0.18 * exp(-abs(x - uConeX) * 1.4);
  // lightning inside the plume sometimes
  // distant ridge
  float rb = ridgeBack(x);
  if (y < rb) col = mix(uSkyHor * 0.18, vec3(0.02), 0.5) + uGlowCol * 0.05 * exp(-abs(x - uConeX) * 2.);
  // the volcano
  float ch = cone(x);
  if (y < ch) {
    float depth = ch - y;
    vec3 rock = vec3(0.035, 0.03, 0.032) * (0.8 + 0.4 * fbm(vec2(x * 30., y * 30.), 3));
    // glowing lava rivers running down from the vent, splitting as they go
    float t = clamp((peak - y) / (peak - 0.05), 0., 1.);
    float lava = 0.;
    float mainDir[2] = float[2](-1., 1.);
    for (int i = 0; i < 5; i++){
      float fi = float(i);
      if (fi >= 2. + uLavaAmt * 3.) break;
      // flows 0 and 1 leave the vent; later ones branch off one of them
      int parent = i < 2 ? i : (i % 2);
      float pd = mainDir[parent] * (0.6 + 0.5 * hash12(vec2(float(parent), uSeed.x * 20.)));
      float pcx = uConeX + pd * (0.12 * t + 0.35 * t * t) + 0.03 * gnoise(vec2(t * 9. + float(parent) * 3.1, float(parent))) * t;
      float cx = pcx, start = 0.;
      if (i >= 2) {
        start = 0.25 + 0.35 * hash12(vec2(fi, 4.4));
        float tt = max(t - start, 0.);
        cx = pcx + mainDir[parent] * (hash12(vec2(fi, 7.7)) - 0.65) * 0.9 * tt + 0.02 * gnoise(vec2(t * 11. + fi, fi)) * tt;
      }
      float wdt = (0.003 + 0.012 * t) * (i < 2 ? 1. : 0.7);
      float l = smoothstep(wdt, wdt * 0.25, abs(x - cx)) * step(start, t);
      float reach = 0.78 + 0.2 * hash12(vec2(fi, 9.));
      lava = max(lava, l * smoothstep(reach, reach - 0.15, t));
    }
    float crust = smoothstep(0.1, 0.5, fbm(vec2(x * 60., y * 60.) + uSeed.zw, 4));
    vec3 lavaCol = mix(uLava * 1.8 + vec3(0.5, 0.25, 0.), uLava * 0.45, crust * 0.6);
    // rock beside the lava glows
    col = rock + uGlowCol * 0.12 * exp(-depth * 10.) + uLava * 0.05 * smoothstep(0.3, 0., abs(x - uConeX)) * (1. - t);
    col = mix(col, lavaCol, lava);
    col += uLava * 0.35 * smoothstep(0.03, 0., abs(x - uConeX)) * smoothstep(0.08, 0., depth);
  }
  // lava lake glow at the base
  col += uLava * 0.12 * exp(-y * 9.) * exp(-abs(x - uConeX) * 1.5);
  // embers drifting up out of the vent
  vec2 eu = vec2((x - uConeX) * 1.2, y - peak);
  vec3 em = starField(eu * 2.5 + vec2(0., -uTime * 0.08) + uSeed.zw * 3., uEmbers * 0.9, 1.2, uSeed.y);
  col += em * uGlowCol * 2. * smoothstep(0.7, 0., length(eu)) * step(-0.02, eu.y);
  col = 1. - exp(-col * 1.5);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const VOLCS = {
    'Night eruption': { top: '#05030a', hor: '#3a0d0a', glow: '#ff5a1a', lava: '#ff7a1a' },
    'Dusk': { top: '#1a1030', hor: '#a0402a', glow: '#ff7a3a', lava: '#ff8a2a' },
    'Ash storm': { top: '#141214', hor: '#4a3028', glow: '#ff6a2a', lava: '#ff6a10' },
    'Blue fire': { top: '#02040e', hor: '#0a1a3a', glow: '#4a9aff', lava: '#5ab0ff' },
  };
  A.register({
    animated: true,
    id: 'volcano', name: 'Volcano', category: 'Nature', blurb: 'Lava rivers and an ash plume at night',
    fx: { grain: 0.15, vignette: 0.35, glow: 0.45 },
    params: [
      P.select('look', 'Mood', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(VOLCS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('plume', 'Ash plume', 0, 1.5, 1),
      P.range('lava', 'Lava flows', 0.34, 1, 0.67),
      P.range('embers', 'Embers', 0, 2, 1),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = VOLCS[rng.or(p.look, rng.weighted([['Night eruption', 4], ['Dusk', 2], ['Ash storm', 2], ['Blue fire', 1]]), p.look)];
      await t.shade(VOLC_FS, {
        uSkyTop: f(lk.top), uSkyHor: f(lk.hor), uGlowCol: f(lk.glow), uLava: f(lk.lava),
        uPlume: p.plume, uLavaAmt: p.lava, uEmbers: p.embers, uConeX: rng.range(-0.25, 0.25) * t.aspect,
      });
    },
  });
})();

/* ============================ PATTERNS ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const KINDS = [
    { value: 'auto', label: 'Surprise me' }, { value: 'terrazzo', label: 'Terrazzo' }, { value: 'truchet', label: 'Truchet' },
    { value: 'scales', label: 'Wave scales' }, { value: 'memphis', label: 'Memphis' }, { value: 'herringbone', label: 'Herringbone' }, { value: 'dots', label: 'Polka dots' },
  ];
  A.register({
    id: 'patterns', name: 'Patterns', category: 'Art', blurb: 'Terrazzo, tiles, scales and more',
    fx: { grain: 0.15, vignette: 0 },
    params: [
      P.palette(),
      P.select('kind', 'Pattern', KINDS, 'auto'),
      P.range('scale', 'Scale', 0.4, 2.5, 1),
      P.range('density', 'Density', 0.3, 1.6, 1),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const pal = A.getPalette(p.palette, rng);
      const kind = rng.or(p.kind, rng.pick(KINDS.slice(1).map((k) => k.value)), p.kind);
      const inks = pal.inks;
      const bg = pal.bg;
      ctx.fillStyle = C.rgba(bg); ctx.fillRect(0, 0, w, h);
      const S = u * 0.08 * p.scale;           // base cell size
      const pick = () => C.rgba(rng.pick(inks));
      if (kind === 'terrazzo') {
        const n = Math.round(((w * h) / (S * S)) * 1.6 * p.density);
        for (let i = 0; i < n; i++) {
          const x = rng.random() * w, y = rng.random() * h;
          const r = S * Math.pow(rng.random(), 2.2) * 0.55 + S * 0.03;
          const sides = rng.int(4, 8);
          ctx.fillStyle = pick();
          ctx.beginPath();
          const rot = rng.range(0, TAU);
          for (let k = 0; k < sides; k++) { const a = rot + (k / sides) * TAU + rng.range(-0.3, 0.3); const rr = r * rng.range(0.55, 1.1); k ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
          ctx.closePath(); ctx.fill();
        }
      } else if (kind === 'truchet') {
        const cell = S * 1.1;
        const lw = cell * 0.16 * p.density;
        const c1 = rng.pick(inks), c2 = rng.pick(inks.filter((c) => c !== c1));
        ctx.lineCap = 'round';
        for (let y = 0; y < h + cell; y += cell) for (let x = 0; x < w + cell; x += cell) {
          ctx.save(); ctx.translate(x + cell / 2, y + cell / 2); if (rng.chance(0.5)) ctx.rotate(Math.PI / 2);
          ctx.strokeStyle = C.rgba(rng.chance(0.85) ? c1 : c2); ctx.lineWidth = lw;
          ctx.beginPath(); ctx.arc(-cell / 2, -cell / 2, cell / 2, 0, Math.PI / 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(cell / 2, cell / 2, cell / 2, Math.PI, Math.PI * 1.5); ctx.stroke();
          ctx.restore();
        }
      } else if (kind === 'scales') {
        const r = S * 0.75;
        const rings = Math.max(2, Math.round(4 * p.density));
        const cols = rng.shuffle(inks).slice(0, 3);
        for (let row = -1, y = -r; y < h + r * 2; row++, y += r * 0.5) {
          const off = (row % 2) * r;
          for (let x = -r * 2 + off; x < w + r * 2; x += r * 2) {
            for (let k = 0; k < rings; k++) {
              const rr = r * (1 - k / rings);
              ctx.fillStyle = C.rgba(k % 2 ? bg : cols[(((row + k) % cols.length) + cols.length) % cols.length]);
              ctx.beginPath(); ctx.arc(x, y + r, rr, Math.PI, 0); ctx.closePath(); ctx.fill();
            }
          }
        }
      } else if (kind === 'memphis') {
        const n = Math.round(((w * h) / (S * S)) * 0.45 * p.density);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (let i = 0; i < n; i++) {
          const x = rng.random() * w, y = rng.random() * h, s = S * rng.range(0.3, 0.8);
          const col = pick(); ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = S * 0.07;
          ctx.save(); ctx.translate(x, y); ctx.rotate(rng.range(0, TAU));
          const k = rng.int(0, 5);
          ctx.beginPath();
          if (k === 0) { ctx.arc(0, 0, s * 0.4, 0, TAU); ctx.fill(); }
          else if (k === 1) { ctx.moveTo(-s / 2, s / 3); ctx.lineTo(0, -s / 2); ctx.lineTo(s / 2, s / 3); ctx.closePath(); ctx.stroke(); }
          else if (k === 2) { for (let q = 0; q <= 16; q++) { const xx = -s + (q / 16) * s * 2; q ? ctx.lineTo(xx, Math.sin(q * 1.2) * s * 0.18) : ctx.moveTo(xx, 0); } ctx.stroke(); }
          else if (k === 3) { ctx.moveTo(-s / 2, 0); ctx.lineTo(s / 2, 0); ctx.moveTo(0, -s / 2); ctx.lineTo(0, s / 2); ctx.stroke(); }
          else if (k === 4) { ctx.arc(0, 0, s * 0.45, 0, Math.PI); ctx.stroke(); }
          else { ctx.rect(-s / 3, -s / 3, s * 0.66, s * 0.66); ctx.stroke(); }
          ctx.restore();
        }
      } else if (kind === 'herringbone') {
        // staircase of horizontal and vertical bricks (L by 1, in brick-width units), repeated in bands, turned 45°
        const Wb = S * 0.38, L = 3;
        const gap = Math.max(0.8, u * 0.0016);
        const cols = rng.shuffle(inks).slice(0, 3);
        ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(Math.PI / 4);
        const R = Math.hypot(w, h) / 2 + L * Wb * 2;
        const N = Math.ceil((2 * R) / Wb) + 2, M = Math.ceil(R / (L * Wb)) + 2;
        for (let m = -M; m <= M; m++) {
          for (let n = -N; n <= N; n++) {
            const ox = (n + m * L) * Wb, oy = (n - m * L) * Wb;
            if (Math.abs(ox) > R + L * Wb || Math.abs(oy) > R + L * Wb) continue;
            const c1 = C.lerp(cols[((n + m) % 3 + 3) % 3], bg, rng.range(0, 0.2));
            const c2 = C.lerp(cols[((n + m + 1) % 3 + 3) % 3], bg, rng.range(0, 0.2));
            ctx.fillStyle = C.rgba(c1); ctx.fillRect(ox + gap / 2, oy + gap / 2, L * Wb - gap, Wb - gap);
            ctx.fillStyle = C.rgba(c2); ctx.fillRect(ox + gap / 2, oy + Wb + gap / 2, Wb - gap, L * Wb - gap);
          }
        }
        ctx.restore();
      } else { // dots
        const cell = S * 0.9;
        const cols = rng.shuffle(inks).slice(0, 2);
        for (let row = 0, y = cell / 2; y < h + cell; row++, y += cell * 0.866) {
          for (let x = (row % 2) * cell / 2; x < w + cell; x += cell) {
            ctx.fillStyle = C.rgba(cols[(row + Math.round(x / cell)) % 2 ? 0 : 1]);
            ctx.beginPath(); ctx.arc(x, y, cell * 0.22 * p.density, 0, TAU); ctx.fill();
          }
        }
      }
      A.draw.paper(ctx, t, 0.6);
    },
  });
})();

/* ============================ TROPICAL BEACH ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const hex = C.hex;
  const BEACH = {
    'Sunset': { sky: ['#2b1c4f', '#c0507a', '#ffb072'], sun: '#fff0c8', sea: '#3a2a5a', sand: '#e0a070', palm: '#1a0d1a', silhouette: true },
    'Golden': { sky: ['#5a6fb8', '#f2a96a', '#ffe0a0'], sun: '#fff6dc', sea: '#4a5a8a', sand: '#e8b884', palm: '#24160f', silhouette: true },
    'Turquoise day': { sky: ['#2a7fd0', '#8fd0f2', '#e8f8ff'], sun: '#ffffff', sea: '#19b5b8', sand: '#f4e2bc', palm: '#2f5a2a', silhouette: false },
    'Pink dusk': { sky: ['#3a2a6a', '#e888b0', '#ffd0c0'], sun: '#fff0f0', sea: '#5a4a8a', sand: '#e8b0a8', palm: '#22142a', silhouette: true },
    'Moonlit': { sky: ['#030818', '#122a55', '#3a5a8a'], sun: '#f2f0e0', sea: '#0c1a3a', sand: '#5a6a80', palm: '#03060e', silhouette: true },
  };
  function palm(ctx, rng, x, y, hgt, col, lean, day, u, trunkCol) {
    // curved trunk made of short segments
    const segs = 14;
    let px = x, py = y, ang = -Math.PI / 2 + lean;
    const pts = [[px, py]];
    for (let i = 0; i < segs; i++) { ang += lean * 0.05 + rng.range(-0.02, 0.02); px += Math.cos(ang) * hgt / segs; py += Math.sin(ang) * hgt / segs; pts.push([px, py]); }
    const w0 = hgt * 0.045, w1 = hgt * 0.022;
    ctx.fillStyle = trunkCol || col;
    ctx.beginPath();
    pts.forEach((q, i) => { const k = i / segs, ww = w0 + (w1 - w0) * k; i ? ctx.lineTo(q[0] - ww, q[1]) : ctx.moveTo(q[0] - ww, q[1]); });
    for (let i = segs; i >= 0; i--) { const k = i / segs, ww = w0 + (w1 - w0) * k; ctx.lineTo(pts[i][0] + ww, pts[i][1]); }
    ctx.closePath(); ctx.fill();
    if (day) { // trunk rings
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = Math.max(1, hgt * 0.004);
      for (let i = 1; i < segs; i++) { const [qx, qy] = pts[i]; const ww = w0 + (w1 - w0) * (i / segs); ctx.beginPath(); ctx.moveTo(qx - ww, qy); ctx.lineTo(qx + ww, qy + hgt * 0.006); ctx.stroke(); }
    }
    // fronds: arching outward and drooping, dense hanging leaflets
    const [cx, cy] = pts[segs];
    const n = rng.int(9, 13);
    ctx.strokeStyle = col; ctx.lineCap = 'round';
    for (let f = 0; f < n; f++) {
      const a0 = -Math.PI * (0.06 + 0.88 * (f + rng.range(0.1, 0.9)) / n);
      const len = hgt * rng.range(0.34, 0.5);
      const droop = rng.range(0.7, 1.4) * (0.6 + 0.6 * Math.abs(Math.cos(a0)));
      const fp = [];
      for (let s = 0; s <= 24; s++) {
        const k = s / 24;
        fp.push([cx + Math.cos(a0) * len * k, cy + Math.sin(a0) * len * k + droop * len * k * k * 0.75]);
      }
      ctx.lineWidth = Math.max(1, hgt * 0.01);
      ctx.beginPath(); fp.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      for (let s = 1; s < 24; s++) {
        const [qx, qy] = fp[s], [nx, ny] = fp[s + 1];
        const dx = nx - qx, dy = ny - qy, dl = Math.hypot(dx, dy) || 1;
        const k = s / 24, ll = len * (0.2 * Math.sin(Math.min(1, k * 1.15) * Math.PI) + 0.03);
        ctx.lineWidth = Math.max(0.8, hgt * 0.009 * (1 - k * 0.6));
        for (const sd of [-1, 1]) {
          // leaflets point forward along the frond and hang down under gravity
          const lx = (-dy / dl) * sd * 0.8 + (dx / dl) * 0.55, ly = (dx / dl) * sd * 0.8 + (dy / dl) * 0.55;
          const ex = qx + lx * ll, ey = qy + ly * ll + ll * 0.55;
          ctx.beginPath(); ctx.moveTo(qx, qy); ctx.quadraticCurveTo(qx + lx * ll * 0.6, qy + ly * ll * 0.6, ex, ey); ctx.stroke();
        }
      }
    }
    // coconuts
    ctx.fillStyle = col;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx + (i - 1) * hgt * 0.025, cy + hgt * 0.03, hgt * 0.022, 0, TAU); ctx.fill(); }
  }
  A.register({
    id: 'beach', name: 'Tropical Beach', category: 'Nature', blurb: 'Palm trees, surf and a setting sun',
    fx: { grain: 0.14, vignette: 0.25, glow: 0.3 },
    params: [
      P.select('look', 'Time', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BEACH).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('palms', 'Palm trees', 0, 5, 2, 1),
      P.range('horizon', 'Horizon', 0.35, 0.65, 0.52),
      P.range('waves', 'Surf', 0, 1.5, 1),
      P.toggle('birds', 'Birds', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = BEACH[rng.or(p.look, rng.weighted([['Sunset', 3], ['Golden', 2], ['Turquoise day', 2], ['Pink dusk', 2], ['Moonlit', 1]]), p.look)];
      const sky = lk.sky.map(hex), sunC = hex(lk.sun), sea = hex(lk.sea), sand = hex(lk.sand), palmC = C.rgba(hex(lk.palm));
      const hy = h * p.horizon;
      ctx.fillStyle = A.draw.vgrad(ctx, 0, hy, [[0, C.rgba(sky[0])], [0.6, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, hy + 1);
      // sun low on the horizon, with glow
      const sx = w * rng.range(0.3, 0.7), sr = u * rng.range(0.05, 0.08);
      const sy = lk.silhouette ? hy - sr * rng.range(0.3, 1.4) : h * 0.15;
      const g = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 10);
      g.addColorStop(0, C.rgba(sunC, 0.6)); g.addColorStop(0.25, C.rgba(sky[2], 0.25)); g.addColorStop(1, C.rgba(sky[2], 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, hy); ctx.clip();
      ctx.fillStyle = C.rgba(sunC); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill(); ctx.restore();
      // thin streaky clouds lit from below
      for (let i = 0; i < 9; i++) {
        const cy = hy * rng.range(0.15, 0.85), cx = rng.random() * w, cw = u * rng.range(0.25, 0.7), ch = u * rng.range(0.006, 0.02);
        const cg = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
        const cc = C.lerp(sky[1], sunC, 0.35 + 0.4 * (cy / hy));
        cg.addColorStop(0, C.rgba(cc, 0)); cg.addColorStop(0.5, C.rgba(cc, 0.55)); cg.addColorStop(1, C.rgba(cc, 0));
        ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(cx, cy, cw / 2, ch, 0, 0, TAU); ctx.fill();
      }
      // sea with a glittering sun path
      const shore = h * (p.horizon + (1 - p.horizon) * 0.42);
      const sg = ctx.createLinearGradient(0, hy, 0, shore);
      sg.addColorStop(0, C.rgba(C.lerp(sea, sky[2], 0.45))); sg.addColorStop(1, C.rgba(sea));
      ctx.fillStyle = sg; ctx.fillRect(0, hy, w, shore - hy + 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 400 * p.waves + 120; i++) {
        const k = Math.pow(rng.random(), 1.6);
        const y = hy + k * (shore - hy);
        const spread = sr * (1.2 + k * 6);
        const x = sx + rng.gauss(0, spread * 0.5);
        const l = u * (0.004 + k * 0.03) * rng.range(0.5, 1.5);
        ctx.fillStyle = C.rgba(sunC, (0.5 - k * 0.3) * rng.range(0.3, 1) * (lk.silhouette ? 1 : 0.5));
        ctx.fillRect(x - l / 2, y, l, Math.max(1, u * 0.0012 * (1 + k * 2)));
      }
      ctx.restore();
      // wave lines and the wet-sand edge
      ctx.strokeStyle = C.rgba(C.lerp(sea, [255, 255, 255], 0.5), 0.35);
      for (let i = 0; i < 6 * p.waves; i++) {
        const k = (i + 1) / (6 * p.waves + 1), y = hy + Math.pow(k, 0.7) * (shore - hy);
        ctx.lineWidth = Math.max(1, u * 0.0015 * (1 + k * 2));
        ctx.beginPath();
        for (let x = 0; x <= w; x += w / 80) { const yy = y + noise.n2(x / u * 3, i * 3.7) * u * 0.004 * (1 + k * 3); x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
        ctx.stroke();
      }
      // sand
      const edge = [];
      for (let i = 0; i <= 100; i++) { const x = (i / 100) * w; edge.push([x, shore + noise.fbm2(x / u * 1.6, 9.1, 3) * u * 0.04]); }
      const sd = ctx.createLinearGradient(0, shore, 0, h);
      const sandC = lk.silhouette ? C.lerp(sand, hex(lk.palm), 0.35) : sand;
      sd.addColorStop(0, C.rgba(C.lerp(sandC, sea, 0.35))); sd.addColorStop(0.25, C.rgba(sandC)); sd.addColorStop(1, C.rgba(C.lerp(sandC, hex(lk.palm), 0.35)));
      ctx.fillStyle = sd;
      ctx.beginPath(); ctx.moveTo(0, h); edge.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      // foam line where the waves wash up
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1, u * 0.004);
      ctx.beginPath(); edge.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1] - u * 0.004) : ctx.moveTo(q[0], q[1] - u * 0.004))); ctx.stroke();
      // the wet sand reflects the sun a little
      const wr = ctx.createRadialGradient(sx, shore + u * 0.03, 0, sx, shore + u * 0.03, u * 0.25);
      wr.addColorStop(0, C.rgba(sunC, 0.25)); wr.addColorStop(1, C.rgba(sunC, 0));
      ctx.fillStyle = wr; ctx.fillRect(0, shore, w, u * 0.3);
      // palms leaning in from the sides
      for (let i = 0; i < p.palms; i++) {
        const left = i % 2 === 0;
        const x = left ? w * rng.range(0.02, 0.22) : w * rng.range(0.78, 0.98);
        const base = h + u * rng.range(0.0, 0.05);
        const hgt = u * rng.range(0.55, 0.85) * (i < 2 ? 1 : 0.75);
        palm(ctx, rng, x, base, hgt, palmC, (left ? 1 : -1) * rng.range(0.08, 0.26), !lk.silhouette, u, lk.silhouette ? palmC : '#7a5a3a');
      }
      if (p.birds) {
        ctx.strokeStyle = C.rgba(hex(lk.palm), 0.8); ctx.lineCap = 'round';
        const bx = w * rng.range(0.3, 0.7), by = hy * rng.range(0.3, 0.6);
        for (let i = 0; i < rng.int(2, 6); i++) {
          const x = bx + rng.gauss(0, u * 0.06), y = by + rng.gauss(0, u * 0.03), s = u * rng.range(0.008, 0.014);
          ctx.lineWidth = Math.max(1, s * 0.2);
          ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.3); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.3); ctx.stroke();
        }
      }
    },
  });
})();

/* ============================ STAR CHART ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const CHARTS = {
    'Navy & gold': { bg: '#0b1633', ink: '#d9b45a', star: '#f4e6c0', faint: '#33466e' },
    'Midnight & silver': { bg: '#07090f', ink: '#c9d2e0', star: '#ffffff', faint: '#2a3140' },
    'Parchment': { bg: '#efe2c4', ink: '#5a3a1e', star: '#2a1a0e', faint: '#c9b48c' },
    'Teal & copper': { bg: '#062a2e', ink: '#d98a52', star: '#ffe6cc', faint: '#1d4a4e' },
    'Plum & rose': { bg: '#1e0f2a', ink: '#e8a0b4', star: '#fff0f4', faint: '#3e2a4e' },
  };
  A.register({
    id: 'starchart', name: 'Star Chart', category: 'Art', blurb: 'A vintage map of imaginary constellations',
    fx: { grain: 0.2, vignette: 0.3 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(CHARTS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('stars', 'Stars', 300, 2500, 1200, 50),
      P.range('const', 'Constellations', 3, 16, 9, 1),
      P.range('size', 'Chart size', 0.6, 1.3, 0.95),
      P.toggle('grid', 'Grid & ring', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = CHARTS[rng.or(p.look, rng.pick(Object.keys(CHARTS)), p.look)];
      const bg = C.hex(lk.bg), ink = C.hex(lk.ink), star = C.hex(lk.star), faint = C.hex(lk.faint);
      ctx.fillStyle = C.rgba(bg); ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = u * 0.46 * p.size;
      const lw = Math.max(0.7, u * 0.0012);
      // the faint band of the galaxy across the chart
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      const ba = rng.range(0, Math.PI);
      for (let i = 0; i < 1600; i++) {
        const s = rng.gauss(0, 1) * R * 1.2, d = rng.gauss(0, R * 0.12) * (1 + 0.5 * noise.n2(s / R * 3, 1.1));
        const x = cx + Math.cos(ba) * s - Math.sin(ba) * d, y = cy + Math.sin(ba) * s + Math.cos(ba) * d;
        ctx.fillStyle = C.rgba(C.lerp(bg, star, 0.25), rng.range(0.1, 0.4)); ctx.beginPath(); ctx.arc(x, y, u * 0.0012, 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (p.grid) {
        ctx.strokeStyle = C.rgba(faint); ctx.lineWidth = lw;
        for (let r = 1; r <= 5; r++) { ctx.beginPath(); ctx.arc(cx, cy, (R * r) / 6, 0, TAU); ctx.stroke(); }
        for (let a = 0; a < 12; a++) { const an = (a / 12) * TAU; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(an) * R, cy + Math.sin(an) * R); ctx.stroke(); }
        // an offset ecliptic circle
        ctx.setLineDash([u * 0.006, u * 0.006]); ctx.strokeStyle = C.rgba(ink, 0.5);
        ctx.beginPath(); ctx.ellipse(cx + R * 0.1, cy - R * 0.05, R * 0.78, R * 0.7, rng.range(0, 3), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      // stars: brightness follows a power law, like the real sky
      const stars = [];
      for (let i = 0; i < p.stars; i++) {
        const r = R * Math.sqrt(rng.random()), a = rng.range(0, TAU);
        stars.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, m: Math.pow(rng.random(), 6) });
      }
      for (const s of stars) {
        const rr = u * (0.0008 + 0.006 * s.m);
        ctx.fillStyle = C.rgba(star, 0.5 + 0.5 * s.m); ctx.beginPath(); ctx.arc(s.x, s.y, rr, 0, TAU); ctx.fill();
        if (s.m > 0.7) { // brightest stars get small cross flares
          ctx.strokeStyle = C.rgba(star, 0.7); ctx.lineWidth = lw * 0.8;
          ctx.beginPath(); ctx.moveTo(s.x - rr * 3, s.y); ctx.lineTo(s.x + rr * 3, s.y); ctx.moveTo(s.x, s.y - rr * 3); ctx.lineTo(s.x, s.y + rr * 3); ctx.stroke();
        }
      }
      // constellations: chains through nearby bright stars
      const bright = stars.filter((s) => s.m > 0.05);
      ctx.strokeStyle = C.rgba(ink, 0.9); ctx.lineWidth = lw * 1.8; ctx.lineCap = 'round';
      const used = new Set();
      for (let c = 0; c < p.const && bright.length; c++) {
        let cur = rng.pick(bright);
        if (used.has(cur)) continue;
        const chain = [cur]; used.add(cur);
        const len = rng.int(4, 8);
        for (let k = 0; k < len; k++) {
          let best = null, bd = Infinity;
          for (const s of bright) {
            if (used.has(s)) continue;
            const d = Math.hypot(s.x - cur.x, s.y - cur.y);
            if (d > R * 0.05 && d < bd && d < R * 0.3) { bd = d; best = s; }
          }
          if (!best) break;
          chain.push(best); used.add(best); cur = best;
        }
        if (chain.length < 3) continue;
        ctx.beginPath(); chain.forEach((s, i) => (i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y))); ctx.stroke();
        if (rng.chance(0.35) && chain.length > 4) { ctx.beginPath(); ctx.moveTo(chain[1].x, chain[1].y); ctx.lineTo(chain[chain.length - 1].x, chain[chain.length - 1].y); ctx.stroke(); }
        for (const s of chain) { ctx.fillStyle = C.rgba(ink); ctx.beginPath(); ctx.arc(s.x, s.y, u * 0.0035, 0, TAU); ctx.fill(); }
      }
      if (p.grid) {
        // outer ring with degree ticks
        ctx.strokeStyle = C.rgba(ink); ctx.lineWidth = lw * 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.06, 0, TAU); ctx.stroke();
        ctx.lineWidth = lw;
        for (let i = 0; i < 360; i += 2) {
          const a = (i / 360) * TAU, l = i % 30 === 0 ? 0.06 : i % 10 === 0 ? 0.035 : 0.018;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * R * (1 + l), cy + Math.sin(a) * R * (1 + l)); ctx.stroke();
        }
        // small ornamental compass points
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU - Math.PI / 2, x = cx + Math.cos(a) * R * 1.12, y = cy + Math.sin(a) * R * 1.12, s = u * 0.014;
          ctx.fillStyle = C.rgba(ink);
          ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 1.6, y + Math.sin(a) * s * 1.6); ctx.lineTo(x + Math.cos(a + Math.PI / 2) * s * 0.5, y + Math.sin(a + Math.PI / 2) * s * 0.5);
          ctx.lineTo(x - Math.cos(a) * s * 0.4, y - Math.sin(a) * s * 0.4); ctx.lineTo(x - Math.cos(a + Math.PI / 2) * s * 0.5, y - Math.sin(a + Math.PI / 2) * s * 0.5); ctx.closePath(); ctx.fill();
        }
      }
      // stars beyond the chart, scattered faintly
      for (let i = 0; i < 300 * t.aspect; i++) {
        const x = rng.random() * w, y = rng.random() * h;
        if (Math.hypot(x - cx, y - cy) < R * 1.2) continue;
        ctx.fillStyle = C.rgba(star, rng.range(0.1, 0.5)); ctx.beginPath(); ctx.arc(x, y, u * 0.001 * (1 + Math.pow(rng.random(), 6) * 3), 0, TAU); ctx.fill();
      }
      A.draw.paper(ctx, t, C.lum(bg) > 0.5 ? 1 : 0.25);
    },
  });
})();

/* ============================ BOHO RETRO ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const BOHO = {
    'Terracotta': ['#f3e6d3', '#c8693f', '#e3a66b', '#a64b2a', '#7a8b6a', '#e8c9a0'],
    'Desert rose': ['#f6e8e1', '#c97c74', '#e7b1a0', '#8e4f4a', '#d9a35b', '#b9c4b0'],
    'Sage': ['#eef0e6', '#8a9a74', '#c9b28a', '#5f6b4e', '#d98e5f', '#e6dcc6'],
    'Seventies': ['#f4e4c1', '#e36b2c', '#f2a93b', '#8c3b2a', '#2f5a5a', '#e8c35c'],
    'Dusk': ['#2a2238', '#e07a5f', '#f2cc8f', '#81b29a', '#3d405b', '#f4f1de'],
    'Ocean': ['#eaf2f0', '#2f6f73', '#7fb3ae', '#e0a96d', '#1f3f4a', '#d8c3a5'],
  };
  A.register({
    id: 'boho', name: 'Boho Retro', category: 'Art', blurb: 'Earthy arches, a 70s sun and groovy stripes',
    fx: { grain: 0.25, vignette: 0.05 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BOHO).map((k) => ({ value: k, label: k }))), 'auto'),
      P.select('motif', 'Motif', [{ value: 'auto', label: 'Surprise me' }, { value: 'arches', label: 'Rainbow arches' }, { value: 'sun', label: 'Sun & hills' }, { value: 'stripes', label: 'Groovy stripes' }, { value: 'grid', label: 'Arch grid' }], 'auto'),
      P.range('bands', 'Bands', 3, 9, 5, 1),
      P.range('size', 'Size', 0.5, 1.4, 1),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const pal = BOHO[rng.or(p.look, rng.pick(Object.keys(BOHO)), p.look)].map(C.hex);
      const bg = pal[0], inks = pal.slice(1);
      const motif = rng.or(p.motif, rng.pick(['arches', 'sun', 'stripes', 'grid']), p.motif);
      ctx.fillStyle = C.rgba(bg); ctx.fillRect(0, 0, w, h);
      const order = rng.shuffle(inks);
      const nb = p.bands;
      function arch(cx, base, outerR, bandW, cols) {
        for (let i = 0; i < cols.length; i++) {
          const r = outerR - i * bandW;
          if (r <= 0) break;
          ctx.fillStyle = C.rgba(cols[i]);
          ctx.beginPath(); ctx.moveTo(cx - r, base); ctx.arc(cx, base, r, Math.PI, 0); ctx.lineTo(cx + r, base); ctx.closePath(); ctx.fill();
        }
      }
      if (motif === 'arches') {
        const R = u * 0.42 * p.size, bw = R / (nb + 0.6);
        const cols = Array.from({ length: nb }, (_, i) => order[i % order.length]).concat([bg]);
        arch(w / 2, h * 0.78, R, bw, cols);
        // a little sun above and dots for texture
        ctx.fillStyle = C.rgba(order[(nb + 1) % order.length]);
        ctx.beginPath(); ctx.arc(w / 2 + R * 0.7, h * 0.78 - R * 1.05, R * 0.14, 0, TAU); ctx.fill();
        ctx.fillStyle = C.rgba(C.lerp(bg, order[0], 0.35));
        ctx.fillRect(0, h * 0.78, w, h * 0.22);
      } else if (motif === 'sun') {
        const sr = u * 0.2 * p.size, sx = w * rng.range(0.35, 0.65), sy = h * 0.5;
        // rays
        ctx.strokeStyle = C.rgba(order[1]); ctx.lineWidth = u * 0.006; ctx.lineCap = 'round';
        for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * sr * 1.25, sy + Math.sin(a) * sr * 1.25); ctx.lineTo(sx + Math.cos(a) * sr * (i % 2 ? 1.5 : 1.7), sy + Math.sin(a) * sr * (i % 2 ? 1.5 : 1.7)); ctx.stroke(); }
        ctx.fillStyle = C.rgba(order[0]); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
        // layered rounded hills
        for (let L = 0; L < Math.min(nb, 6); L++) {
          const k = L / Math.max(1, Math.min(nb, 6) - 1);
          const base = h * (0.62 + 0.3 * k);
          ctx.fillStyle = C.rgba(order[(L + 2) % order.length]);
          ctx.beginPath(); ctx.moveTo(0, h);
          for (let i = 0; i <= 80; i++) { const x = (i / 80) * w; ctx.lineTo(x, base - u * 0.08 * (0.6 + 0.6 * Math.sin((x / u) * (2.2 + L * 0.5) + L * 1.9 + rng.random() * 0.02))); }
          ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        }
      } else if (motif === 'stripes') {
        // flowing parallel bands following a wavy curve
        const bw = u * 0.06 * p.size;
        const total = Math.ceil((h + u) / bw) + 4;
        for (let i = -2; i <= total; i++) { // top band first; each later band covers everything below its edge
          ctx.fillStyle = C.rgba(order[((i % order.length) + order.length) % order.length]);
          ctx.beginPath(); ctx.moveTo(-10, h + 10);
          for (let x = -10; x <= w + 10; x += w / 100) {
            const y = -u * 0.3 + i * bw + Math.sin((x / u) * 2.4) * u * 0.18 + noise.n2(x / u * 0.6, 3.3) * u * 0.1;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w + 10, h + 10); ctx.closePath(); ctx.fill();
        }
      } else { // grid of small rainbow arches
        const cell = u * 0.22 * p.size;
        const cols = Math.ceil(w / cell) + 1, rows = Math.ceil(h / cell) + 1;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const cx = i * cell + cell / 2, base = j * cell + cell * 0.8;
          const sh = rng.shuffle(inks).slice(0, Math.min(nb, 4)).concat([bg]);
          arch(cx, base, cell * 0.42, (cell * 0.42) / (Math.min(nb, 4) + 0.5), sh);
        }
      }
      A.draw.paper(ctx, t, 0.9);
    },
  });
})();

/* ============================ DREAMY CLOUDS ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const SKIES = {
    'Cotton candy': { top: '#7fb3f0', bot: '#ffc9d9', lit: '#ffffff', shade: '#c7a9d8', sun: '#fff0e6' },
    'Golden hour': { top: '#4f6fb5', bot: '#ffc27a', lit: '#fff3dc', shade: '#d98a7a', sun: '#ffd28a' },
    'Lavender': { top: '#7a6fc8', bot: '#f2c4e0', lit: '#fbf3ff', shade: '#9f8ac9', sun: '#ffe8f4' },
    'Clear day': { top: '#2f7fd8', bot: '#bfe3fb', lit: '#ffffff', shade: '#a9bfd8', sun: '#ffffff' },
    'Sunset fire': { top: '#3a2f6e', bot: '#ff8a4a', lit: '#ffd0a0', shade: '#8a3a5a', sun: '#ffb070' },
    'Mint dream': { top: '#5ab0c8', bot: '#d9f5e8', lit: '#ffffff', shade: '#9fc8c0', sun: '#fffbe8' },
  };
  A.register({
    animated: true,
    id: 'clouds', name: 'Dreamy Clouds', category: 'Nature', blurb: 'A soft sea of pastel clouds',
    fx: { grain: 0.18, vignette: 0.1, glow: 0.2 },
    params: [
      P.select('look', 'Sky', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SKIES).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('layers', 'Layers', 2, 6, 4, 1),
      P.range('cover', 'Height', 0.6, 1.6, 1),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const s = SKIES[rng.or(p.look, rng.pick(Object.keys(SKIES)), p.look)];
      const top = C.hex(s.top), bot = C.hex(s.bot), lit = C.hex(s.lit), shade = C.hex(s.shade), sun = C.hex(s.sun);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h, [[0, C.rgba(top)], [1, C.rgba(bot)]]);
      ctx.fillRect(0, 0, w, h);
      const sx = w * rng.range(0.2, 0.8), sy = h * rng.range(0.12, 0.3);
      let g = ctx.createRadialGradient(sx, sy, 0, sx, sy, u * 0.6);
      g.addColorStop(0, C.rgba(sun, 0.75)); g.addColorStop(0.15, C.rgba(sun, 0.3)); g.addColorStop(1, C.rgba(sun, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.rgba(C.lerp(sun, [255, 255, 255], 0.6)); ctx.beginPath(); ctx.arc(sx, sy, u * 0.035, 0, Math.PI * 2); ctx.fill();
      const n = p.layers;
      const drift = t.time * u * 0.01;
      for (let L = 0; L < n; L++) {
        const k = n === 1 ? 1 : L / (n - 1);                 // 0 far .. 1 near
        const base = h * (0.42 + 0.5 * k) - (p.cover - 1) * h * 0.25;
        const rMin = u * (0.03 + 0.07 * k), rMax = u * (0.07 + 0.16 * k);
        const skyHere = C.lerp(top, bot, base / h);
        const fade = 0.55 * (1 - k);                           // far clouds melt into the sky
        const cLit = C.lerp(lit, skyHere, fade), cShade = C.lerp(shade, skyHere, fade * 0.8);
        // one merged silhouette per layer: circles sitting on the baseline, plus smaller billows on top
        const puffs = [];
        let x = -rMax * 2 + ((drift * (0.5 + k)) % (rMax * 2));
        while (x < w + rMax * 2) {
          const r = rng.range(rMin, rMax) * (0.75 + 0.5 * Math.abs(Math.sin(x / u * 1.7 + L * 2.3)));
          puffs.push([x, base, r]);
          if (rng.chance(0.6)) puffs.push([x + rng.range(-0.3, 0.3) * r, base - r * rng.range(0.55, 0.85), r * rng.range(0.45, 0.65)]);
          x += r * rng.range(0.8, 1.3);
        }
        const lay = document.createElement('canvas'); lay.width = w; lay.height = h;
        const lc = lay.getContext('2d');
        lc.fillStyle = '#000';
        for (const [px, py, r] of puffs) { lc.beginPath(); lc.arc(px, py, r, 0, Math.PI * 2); lc.fill(); }
        lc.fillRect(0, base, w, h - base);
        lc.globalCompositeOperation = 'source-atop';
        // body: lit along the top, shaded toward the base
        const vg = lc.createLinearGradient(0, base - rMax * 1.6, 0, base + rMax * 0.6);
        vg.addColorStop(0, C.rgba(C.lerp(cLit, [255, 255, 255], 0.2))); vg.addColorStop(0.55, C.rgba(cLit)); vg.addColorStop(1, C.rgba(cShade));
        lc.fillStyle = vg; lc.fillRect(0, 0, w, h);
        // each billow: a soft shadow on the side away from the sun, a soft highlight on the side facing it
        for (const [px, py, r] of puffs) {
          const dx = sx - px, dy = sy - py, dl = Math.hypot(dx, dy) || 1;
          const sh = lc.createRadialGradient(px - (dx / dl) * r * 0.45, py - (dy / dl) * r * 0.45 + r * 0.25, 0, px - (dx / dl) * r * 0.45, py - (dy / dl) * r * 0.45 + r * 0.25, r * 0.9);
          sh.addColorStop(0, C.rgba(cShade, 0.32)); sh.addColorStop(1, C.rgba(cShade, 0));
          lc.fillStyle = sh; lc.fillRect(px - r * 2, py - r * 2, r * 4, r * 4);
          const hi = lc.createRadialGradient(px + (dx / dl) * r * 0.35, py - r * 0.45, 0, px + (dx / dl) * r * 0.35, py - r * 0.45, r * 0.8);
          hi.addColorStop(0, C.rgba(C.lerp(cLit, sun, 0.3), 0.85)); hi.addColorStop(1, C.rgba(cLit, 0));
          lc.fillStyle = hi; lc.fillRect(px - r * 2, py - r * 2, r * 4, r * 4);
        }
        ctx.drawImage(lay, 0, 0);
        // soft haze over each farther layer
        if (L < n - 1) { const hz = ctx.createLinearGradient(0, base - rMax, 0, h); hz.addColorStop(0, C.rgba(skyHere, 0)); hz.addColorStop(1, C.rgba(skyHere, 0.25 * (1 - k))); ctx.fillStyle = hz; ctx.fillRect(0, base - rMax, w, h); }
        await t.job.yield();
      }
    },
  });
})();

/* ============================ ALIEN WORLD ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const WORLDS = {
    'Violet dunes': { sky: '#2a1450', far: '#6a3a8a', near: '#140a22', glow: '#ff7ad9', plant: '#5affd0' },
    'Teal moon': { sky: '#062a3a', far: '#1f6a6a', near: '#04121a', glow: '#7affe6', plant: '#ffb35a' },
    'Crimson': { sky: '#2a0a14', far: '#7a2a2a', near: '#12040a', glow: '#ff8a4a', plant: '#ffe066' },
    'Ice giant': { sky: '#0a1430', far: '#3a5a8a', near: '#060a18', glow: '#9ad0ff', plant: '#c08aff' },
  };
  A.register({
    id: 'alien', name: 'Alien World', category: 'Space', blurb: 'A giant planet rising over strange lands',
    fx: { grain: 0.15, vignette: 0.3, glow: 0.35 },
    params: [
      P.select('look', 'World', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(WORLDS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('planet', 'Planet size', 0.5, 2, 1),
      P.range('spires', 'Rock spires', 0, 12, 5, 1),
      P.range('glow', 'Glowing plants', 0, 1.5, 0.8),
      P.toggle('suns', 'Twin suns', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = WORLDS[rng.or(p.look, rng.pick(Object.keys(WORLDS)), p.look)];
      const sky = C.hex(lk.sky), far = C.hex(lk.far), near = C.hex(lk.near), glow = C.hex(lk.glow), plant = C.hex(lk.plant);
      // the sky: a planet vista, with the planet raised up over the horizon
      let pSide = 1;
      const sub = Object.assign({}, t, {
        planetAt: (R, side) => { pSide = side; return [side * rng.range(0.12, 0.3) * t.aspect, rng.range(0.14, 0.3) - R * 0.1]; },
      });
      const planetGen = A.byId('planet');
      await planetGen.render(ctx, Object.assign(sub, { shade: t.shade }), A.resolveParams(planetGen, { size: Math.min(p.planet * 0.72, 1.3), type: rng.pick(['gas', 'gas', 'ice', 'terran']), rings: rng.chance(0.65) ? 'yes' : 'no', stars: 1.2, atmo: 1, moon: rng.chance(0.5) }));
      // tint the sky toward this world's colour
      ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = C.rgba(sky, 0.6); ctx.fillRect(0, 0, w, h); ctx.restore();
      if (p.suns) {
        for (let i = 0; i < 2; i++) {
          const x = w * (0.5 - pSide * rng.range(0.15, 0.4)), y = h * rng.range(0.45, 0.56) - i * u * 0.05, r = u * (i ? 0.012 : 0.02);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r * 14);
          g.addColorStop(0, C.rgba([255, 250, 240], 1)); g.addColorStop(0.07, C.rgba(glow, 0.6)); g.addColorStop(1, C.rgba(glow, 0));
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r * 14, y - r * 14, r * 28, r * 28); ctx.restore();
        }
      }
      // horizon haze
      const hz = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.7);
      hz.addColorStop(0, C.rgba(glow, 0)); hz.addColorStop(1, C.rgba(glow, 0.22));
      ctx.fillStyle = hz; ctx.fillRect(0, h * 0.45, w, h * 0.3);
      // layered alien ridges with tall spires and arches
      const layers = 3;
      for (let L = 0; L < layers; L++) {
        const k = L / (layers - 1);
        const col = C.lerp(far, near, k);
        const base = h * (0.62 + 0.18 * k);
        const pts = A.ridge(t, base, u * (0.1 + 0.05 * k), 1.1);
        ctx.fillStyle = C.rgba(col);
        ctx.beginPath(); A.draw.smoothPath(ctx, pts, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        const ns = Math.round(p.spires * (0.4 + k * 0.6));
        for (let i = 0; i < ns; i++) {
          const idx = rng.int(5, pts.length - 6), [x, y] = pts[idx];
          const sh = u * rng.range(0.08, 0.3) * (0.5 + k), sw = sh * rng.range(0.08, 0.16);
          ctx.beginPath(); ctx.moveTo(x - sw, y + 2);
          ctx.bezierCurveTo(x - sw * 0.6, y - sh * 0.5, x - sw * 0.2 + rng.range(-1, 1) * sw, y - sh * 0.8, x + rng.range(-0.5, 0.5) * sw, y - sh);
          ctx.bezierCurveTo(x + sw * 0.3, y - sh * 0.7, x + sw * 0.5, y - sh * 0.4, x + sw, y + 2); ctx.closePath(); ctx.fill();
          // glowing rim on the side facing the horizon light
          ctx.strokeStyle = C.rgba(glow, 0.25 * (1 - k * 0.5)); ctx.lineWidth = Math.max(1, u * 0.0015); ctx.stroke();
        }
        if (k > 0.4 && rng.chance(0.6)) { // a natural arch
          const idx = rng.int(20, pts.length - 20), [x, y] = pts[idx], aw = u * rng.range(0.12, 0.22), ah = aw * rng.range(0.6, 1.1), th = aw * 0.18;
          ctx.beginPath(); ctx.moveTo(x - aw / 2 - th, y + 2); ctx.bezierCurveTo(x - aw / 2 - th, y - ah * 1.3, x + aw / 2 + th, y - ah * 1.3, x + aw / 2 + th, y + 2);
          ctx.lineTo(x + aw / 2, y + 2); ctx.bezierCurveTo(x + aw / 2, y - ah * 0.95, x - aw / 2, y - ah * 0.95, x - aw / 2, y + 2); ctx.closePath(); ctx.fill();
        }
        // bioluminescent plants on the nearer ground
        if (k > 0.3 && p.glow > 0) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const np = Math.round(55 * p.glow * t.aspect * k);
          for (let i = 0; i < np; i++) {
            const idx = rng.int(0, pts.length - 1), [x, y0] = pts[idx];
            const y = y0 + rng.range(0, h - y0) * 0.6;
            const r = u * rng.range(0.0015, 0.006) * (0.6 + k);
            const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
            g.addColorStop(0, C.rgba(C.lerp(plant, [255, 255, 255], 0.4), 0.9)); g.addColorStop(0.25, C.rgba(plant, 0.5)); g.addColorStop(1, C.rgba(plant, 0));
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill();
            // a stem
            ctx.strokeStyle = C.rgba(plant, 0.35); ctx.lineWidth = Math.max(0.6, r * 0.3);
            ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + rng.range(-1, 1) * r * 2, y + r * 4, x, y + r * 8); ctx.stroke();
          }
          ctx.restore();
        }
        await t.job.yield();
      }
    },
  });
})();

/* ============================ COMET ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const DUSKS = {
    'Twilight': { top: '#030616', mid: '#16254f', low: '#e0875a', land: '#05070d' },
    'Deep night': { top: '#010208', mid: '#0a1228', low: '#24365e', land: '#020306' },
    'Desert dusk': { top: '#06051a', mid: '#3a2350', low: '#f09a5a', land: '#120806' },
    'Arctic': { top: '#020812', mid: '#0c2a3a', low: '#4fa0a0', land: '#03080c' },
  };
  A.register({
    animated: true,
    id: 'comet', name: 'Comet', category: 'Space', blurb: 'A great comet over the evening horizon',
    fx: { grain: 0.15, vignette: 0.3, glow: 0.3 },
    params: [
      P.select('look', 'Sky', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(DUSKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('tail', 'Tail length', 0.4, 1.6, 1),
      P.range('bright', 'Brightness', 0.4, 1.6, 1),
      P.range('stars', 'Stars', 0, 2, 1),
      P.toggle('lake', 'Lake reflection', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const sky = DUSKS[rng.or(p.look, rng.pick(Object.keys(DUSKS)), p.look)];
      const top = C.hex(sky.top), mid = C.hex(sky.mid), low = C.hex(sky.low), land = C.hex(sky.land);
      const hy = h * rng.range(0.7, 0.78);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, hy, [[0, C.rgba(top)], [0.65, C.rgba(mid)], [1, C.rgba(low)]]);
      ctx.fillRect(0, 0, w, hy + 1);
      // stars, fading toward the bright horizon
      for (let i = 0; i < 900 * p.stars * t.aspect; i++) {
        const y = Math.pow(rng.random(), 1.3) * hy;
        const a = (1 - y / hy) * rng.range(0.2, 1);
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(rng.random() * w, y, u * 0.0008 * (0.5 + Math.pow(rng.random(), 6) * 3), 0, TAU); ctx.fill();
      }
      // the comet: head low in the sky, tails pointing away from the (set) sun, i.e. upward
      const hx = w * rng.range(0.3, 0.7), hyC = hy - h * rng.range(0.12, 0.25);
      const ang = -Math.PI / 2 + rng.range(-0.55, 0.55);           // tail direction
      const L = u * 0.75 * p.tail;
      const curve = rng.sign() * rng.range(0.12, 0.3);
      const wobble = Math.sin(t.time * 0.3) * 0.01;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // dust tail: broad, curved, golden-white, made of many faint strands
      const strands = 160;
      for (let i = 0; i < strands; i++) {
        const spread = rng.gauss(0, 0.07);
        const len = L * rng.range(0.55, 1);
        const a0 = ang + spread;
        ctx.strokeStyle = C.rgba(C.lerp([255, 236, 200], [255, 255, 255], rng.random() * 0.5), 0.018 * p.bright);
        ctx.lineWidth = u * rng.range(0.004, 0.02);
        ctx.beginPath(); ctx.moveTo(hx, hyC);
        const cx = hx + Math.cos(a0) * len * 0.5 + Math.cos(a0 + Math.PI / 2) * len * (curve + wobble);
        const cy = hyC + Math.sin(a0) * len * 0.5 + Math.sin(a0 + Math.PI / 2) * len * (curve + wobble);
        ctx.quadraticCurveTo(cx, cy, hx + Math.cos(a0 + curve * 0.9) * len, hyC + Math.sin(a0 + curve * 0.9) * len);
        ctx.stroke();
      }
      // ion tail: straight, narrow, blue, with faint streamers
      for (let i = 0; i < 40; i++) {
        const a0 = ang + rng.gauss(0, 0.012), len = L * rng.range(0.7, 1.25);
        const g = ctx.createLinearGradient(hx, hyC, hx + Math.cos(a0) * len, hyC + Math.sin(a0) * len);
        g.addColorStop(0, C.rgba([150, 200, 255], 0.09 * p.bright)); g.addColorStop(1, C.rgba([80, 140, 255], 0));
        ctx.strokeStyle = g; ctx.lineWidth = u * rng.range(0.001, 0.005);
        ctx.beginPath(); ctx.moveTo(hx, hyC); ctx.lineTo(hx + Math.cos(a0) * len, hyC + Math.sin(a0) * len); ctx.stroke();
      }
      // coma and nucleus
      let g = ctx.createRadialGradient(hx, hyC, 0, hx, hyC, u * 0.05);
      g.addColorStop(0, C.rgba([255, 255, 255], 0.95 * Math.min(1, p.bright))); g.addColorStop(0.15, C.rgba([200, 255, 230], 0.5 * p.bright)); g.addColorStop(1, C.rgba([120, 200, 255], 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hyC, u * 0.05, 0, TAU); ctx.fill();
      ctx.restore();
      // horizon glow
      const hg = ctx.createLinearGradient(0, hy - h * 0.2, 0, hy);
      hg.addColorStop(0, C.rgba(low, 0)); hg.addColorStop(1, C.rgba(low, 0.35));
      ctx.fillStyle = hg; ctx.fillRect(0, hy - h * 0.2, w, h * 0.2);
      // land: hills with a few trees, and an optional lake mirroring the sky
      const ridge = A.ridge(t, hy, u * 0.05, 0.7);
      ctx.fillStyle = C.rgba(land);
      ctx.beginPath(); A.draw.smoothPath(ctx, ridge, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 25 * t.aspect; i++) { const idx = rng.int(0, ridge.length - 1); A.draw.pine(ctx, ridge[idx][0], ridge[idx][1] + 2, u * rng.range(0.02, 0.06), C.rgba(land)); }
      if (p.lake) {
        const wl = hy + (h - hy) * 0.3, lh = h - wl;
        ctx.save(); ctx.beginPath(); ctx.rect(0, wl, w, lh); ctx.clip();
        ctx.translate(0, wl * 2); ctx.scale(1, -1); ctx.globalAlpha = 0.5;
        ctx.drawImage(ctx.canvas, 0, wl - lh, w, lh, 0, wl - lh, w, lh);
        ctx.restore();
        ctx.fillStyle = C.rgba(land, 0.45); ctx.fillRect(0, wl, w, lh);
        ctx.strokeStyle = C.rgba(low, 0.12); ctx.lineWidth = Math.max(1, u * 0.0012);
        for (let i = 0; i < 70; i++) { const y = wl + Math.pow(rng.random(), 1.5) * lh, x = rng.random() * w, l = u * rng.range(0.02, 0.1); ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.lineTo(x + l / 2, y); ctx.stroke(); }
      }
    },
  });
})();

/* ============================ NEON LIGHT TRAILS ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const NEONS = {
    'Cyberpunk': ['#07060f', '#ff2bd6', '#00f0ff', '#8a5cff'],
    'Sunset': ['#0d0608', '#ff6a3d', '#ffb000', '#ff2d6f'],
    'Aqua': ['#020a0e', '#00ffd5', '#3a8bff', '#b6ff5c'],
    'Fire & ice': ['#06070c', '#ff4d2d', '#4dc9ff', '#ffffff'],
    'Vapor': ['#0b0718', '#ff71ce', '#01cdfe', '#b967ff'],
  };
  A.register({
    animated: true,
    id: 'neon', name: 'Neon Trails', category: 'Abstract', blurb: 'Ribbons of light in a long exposure',
    fx: { grain: 0.1, vignette: 0.3, glow: 0.6 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(NEONS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('trails', 'Trails', 2, 30, 9, 1),
      P.range('swirl', 'Swirl', 0.2, 2, 1),
      P.range('width', 'Thickness', 0.3, 2, 1),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const pal = NEONS[rng.or(p.look, rng.pick(Object.keys(NEONS)), p.look)].map(C.hex);
      const bg = pal[0], cols = pal.slice(1);
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
      g.addColorStop(0, C.rgba(C.lerp(bg, cols[0], 0.08))); g.addColorStop(1, C.rgba(bg));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const off = rng.range(0, 99), ph = t.time * 0.15;
      for (let i = 0; i < p.trails; i++) {
        const col = rng.pick(cols);
        // each trail: a smooth path steered by slowly varying noise
        let x = rng.range(-0.1, 1.1) * w, y = rng.range(-0.1, 1.1) * h;
        let a = rng.range(0, Math.PI * 2);
        const pts = [];
        const steps = 320;
        const sp = u * 0.006;
        for (let s = 0; s < steps; s++) {
          a += noise.n2(x / u * 0.9 * p.swirl + off, y / u * 0.9 * p.swirl + i * 0.37 + ph) * 0.09 * p.swirl;
          x += Math.cos(a) * sp; y += Math.sin(a) * sp;
          pts.push([x, y]);
        }
        const width = u * rng.range(0.0015, 0.005) * p.width;
        // a bundle of parallel strands that fan in and out along the path
        const nStr = rng.int(1, 6);
        const spread = u * rng.range(0.004, 0.012);
        const c2 = rng.pick(cols);
        for (let sI = 0; sI < nStr; sI++) {
          const o = nStr === 1 ? 0 : sI / (nStr - 1) - 0.5;
          const sc = C.lerp(col, c2, nStr === 1 ? 0 : sI / (nStr - 1));
          const sp2 = pts.map(([qx, qy], k) => {
            const [nx, ny] = pts[Math.min(k + 1, pts.length - 1)], [bx, by] = pts[Math.max(k - 1, 0)];
            const dx = nx - bx, dy = ny - by, dl = Math.hypot(dx, dy) || 1;
            const fan = spread * (0.4 + 0.6 * Math.sin((k / pts.length) * Math.PI * rng.range(1, 1.01) + i));
            return [qx - (dy / dl) * o * fan * nStr, qy + (dx / dl) * o * fan * nStr];
          });
          for (const [wm, al] of [[10, 0.025], [5, 0.05], [2.2, 0.16], [1, 0.55]]) {
            ctx.strokeStyle = C.rgba(sc, al); ctx.lineWidth = width * wm;
            ctx.beginPath(); sp2.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = width * 0.35;
          ctx.beginPath(); sp2.forEach((q, k) => (k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
        }
        if (i % 4 === 0) await t.job.yield();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  });
})();

/* ============================ ZEN GARDEN ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const ZEN_FS = `
uniform vec3 uSand, uShadow, uStone, uMoss;
uniform vec4 uS0, uS1, uS2, uS3, uS4;   // stones: x, y, radius, used
uniform float uN, uSpacing, uLight;
float stoneD(vec2 p, vec4 s){ vec2 d = (p - s.xy); d.x *= 0.85; float a = atan(d.y, d.x); return length(d) - s.z * (1. + 0.16 * sin(a * 2. + s.x * 9.) + 0.08 * sin(a * 5. + s.y * 7.)); }
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  // distance to the nearest stone shapes how the rake lines flow
  float d = 1e3;
  vec4 S[5] = vec4[5](uS0, uS1, uS2, uS3, uS4);
  float minD = 1e3; int near = 0;
  for (int i = 0; i < 5; i++){
    if (float(i) >= uN) break;
    float di = stoneD(uv, S[i]);
    if (di < minD) { minD = di; near = i; }
  }
  // straight raked rows far from stones, concentric rings near them, blended smoothly
  float rows = uv.y / uSpacing + 0.12 * gnoise(uv * 2. + uSeed.xy * 5.);
  float rings = minD / uSpacing;
  // a fixed number of rings around each stone, cutting cleanly into the straight rows
  float ringZone = 6.;
  bool inRings = rings < ringZone;
  float field = inRings ? rings : rows;
  float boundary = smoothstep(0.35, 0., abs(rings - ringZone));
  // a ridge profile: sand heaped between rake tines
  float ph = fract(field);
  float hgt = 0.5 - 0.5 * cos(ph * 6.2831);
  // fake lighting from the rake ridges
  float shade = 0.84 + 0.14 * hgt + clamp(sin(ph * 6.2831) * uLight * 0.22, -0.18, 0.18);
  shade *= 1. - 0.12 * boundary;
  vec3 col = uSand * shade;
  col *= 0.95 + 0.08 * gnoise(uv * 80.);          // sand grain
  // stones with soft shadows and moss
  for (int i = 0; i < 5; i++){
    if (float(i) >= uN) break;
    float di = stoneD(uv, S[i]);
    float sh = stoneD(uv - vec2(0.012, -0.018) * S[i].z * 6., S[i]);
    col *= 1. - 0.4 * smoothstep(0.04, -0.01, sh) * smoothstep(-0.005, 0.0, di);
    if (di < 0.) {
      vec2 q = (uv - S[i].xy) / S[i].z;
      float n = fbm(q * 2. + float(i) * 3.3, 5);
      vec3 sc = uStone * (0.7 + 0.5 * n);
      float lit = clamp(dot(normalize(vec3(q, sqrt(max(0., 1. - dot(q, q))))), normalize(vec3(-0.5, 0.6, 0.7))), 0., 1.);
      sc *= 0.45 + 0.75 * lit;
      // moss collar at the base
      sc = mix(sc, uMoss * (0.7 + 0.5 * fbm(q * 9., 4)), smoothstep(-0.012, -0.002, di) * 0.9);
      col = mix(col, sc, smoothstep(0., -0.004, di));
    }
  }
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const ZENS = {
    'Pale sand': { sand: '#e8e1d2', shadow: '#a89e8a', stone: '#9a968c', moss: '#5f7a3a' },
    'Warm sand': { sand: '#e2cfae', shadow: '#a08560', stone: '#8a7c6c', moss: '#6a7a3a' },
    'Grey gravel': { sand: '#cfd0cc', shadow: '#8a8c88', stone: '#6c7076', moss: '#4f6a3a' },
    'Night': { sand: '#5a6278', shadow: '#2a3040', stone: '#3a3e4c', moss: '#2a3a2a' },
  };
  A.register({
    id: 'zen', name: 'Zen Garden', category: 'Art', blurb: 'Raked sand rippling around still stones',
    fx: { grain: 0.15, vignette: 0.3 },
    params: [
      P.select('look', 'Sand', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(ZENS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('stones', 'Stones', 1, 5, 3, 1),
      P.range('spacing', 'Rake spacing', 0.008, 0.03, 0.017, 0.001),
      P.range('light', 'Relief', 0, 1.5, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const z = ZENS[rng.or(p.look, rng.pick(Object.keys(ZENS)), p.look)];
      const f = (h) => C.f(C.hex(h));
      const ar = t.aspect;
      const S = [];
      for (let i = 0; i < 5; i++) {
        let s, tries = 0;
        do { s = [rng.range(-0.4, 0.4) * ar, rng.range(-0.3, 0.3), rng.range(0.04, 0.1), 1]; tries++; }
        while (tries < 40 && S.some((q) => Math.hypot(q[0] - s[0], q[1] - s[1]) < q[2] + s[2] + 0.3));
        S.push(s);
      }
      await t.shade(ZEN_FS, { uSand: f(z.sand), uShadow: f(z.shadow), uStone: f(z.stone), uMoss: f(z.moss), uS0: S[0], uS1: S[1], uS2: S[2], uS3: S[3], uS4: S[4], uN: p.stones, uSpacing: p.spacing, uLight: p.light });
    },
  });
})();

/* ============================ RIDGELINES ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const RIDGE = {
    'Ink on paper': { bg: '#f2efe6', a: '#151515', b: '#151515' },
    'White on black': { bg: '#0a0a0c', a: '#f2f2f2', b: '#f2f2f2' },
    'Sunset gradient': { bg: '#120b1e', a: '#ffb36b', b: '#ff3d7f' },
    'Ocean gradient': { bg: '#041220', a: '#6ff0ff', b: '#3a5bff' },
    'Forest': { bg: '#eef1e8', a: '#1f3d2a', b: '#7a9a5a' },
    'Neon': { bg: '#05030c', a: '#00f0ff', b: '#ff2bd6' },
  };
  A.register({
    animated: true,
    id: 'ridgelines', name: 'Ridgelines', category: 'Abstract', blurb: 'Stacked lines rising into peaks',
    fx: { grain: 0.15, vignette: 0.2 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(RIDGE).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('lines', 'Lines', 20, 100, 48, 1),
      P.range('height', 'Peak height', 0.2, 2, 1),
      P.range('width', 'Peak spread', 0.3, 1.5, 0.8),
      P.range('weight', 'Line weight', 0.5, 3, 1.2),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = RIDGE[rng.or(p.look, rng.pick(Object.keys(RIDGE)), p.look)];
      const bg = C.hex(lk.bg), ca = C.hex(lk.a), cb = C.hex(lk.b);
      ctx.fillStyle = C.rgba(bg); ctx.fillRect(0, 0, w, h);
      const n = p.lines;
      const top = h * 0.25, bottom = h * 0.88;
      const marginX = Math.max(w * 0.12, (w - u * 1.1) / 2);
      const off = rng.range(0, 99);
      const centers = Array.from({ length: rng.int(2, 4) }, () => [rng.range(0.25, 0.75), rng.range(0.3, 1)]);
      const lw = Math.max(1, u * 0.0016 * p.weight);
      ctx.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const y0 = top + (bottom - top) * k;
        const pts = [];
        const N = 160;
        for (let j = 0; j <= N; j++) {
          const fx = j / N;
          const x = marginX + (w - 2 * marginX) * fx;
          // peaks concentrate in the middle of each line, as in the classic plot
          let env = 0;
          for (const [c, s] of centers) env += s * Math.exp(-Math.pow((fx - c) / (0.12 * p.width), 2));
          const nz = Math.max(0, noise.fbm2(fx * 7 + off, i * 0.45 + t.time * 0.3, 4) + 0.25) + 0.08 * Math.abs(noise.n2(fx * 40, i));
          pts.push([x, y0 - nz * env * u * 0.22 * p.height]);
        }
        // fill below the line (down to the next line) with the background so this line hides the ones behind it
        ctx.fillStyle = C.rgba(bg);
        ctx.beginPath(); ctx.moveTo(pts[0][0], h); pts.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.lineTo(pts[N][0], h); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = C.rgba(C.lerp(ca, cb, k)); ctx.lineWidth = lw;
        ctx.beginPath(); pts.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      }
      A.draw.paper(ctx, t, C.lum(bg) > 0.5 ? 0.7 : 0.2);
    },
  });
})();

/* ============================ CORAL REEF ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const REEFS = {
    'Tropical': { water: ['#0a5a8a', '#1aa0c0', '#7ad8e0'], corals: ['#ff6f61', '#ffb347', '#ff8fc8', '#b06bff', '#ffd35c', '#4fd1a5'] },
    'Deep': { water: ['#03182e', '#0a3a6a', '#2a7ab0'], corals: ['#ff4f6d', '#ff9a3c', '#c86bff', '#3ce0c0', '#ffe066', '#ff7ad9'] },
    'Pastel': { water: ['#3a8ab0', '#7ac8d8', '#c8f0f0'], corals: ['#ffb5a7', '#fcd5ce', '#cdb4db', '#ffc8dd', '#bde0fe', '#fff1a8'] },
    'Sunset reef': { water: ['#2a2a6a', '#6a4a9a', '#e08a8a'], corals: ['#ff6f61', '#ffd35c', '#ff8fc8', '#7affd0', '#ffffff', '#ffa94d'] },
  };
  function branchCoral(ctx, rng, x, y, size, ang, col, depth) {
    if (depth === 0 || size < 2) return;
    const len = size * rng.range(0.55, 0.8);
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, size * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, x2, y2); ctx.stroke();
    if (depth === 1) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x2, y2, Math.max(1, size * 0.11), 0, TAU); ctx.fill(); }
    const k = rng.int(2, 3);
    for (let i = 0; i < k; i++) branchCoral(ctx, rng, x2, y2, size * rng.range(0.6, 0.78), ang + rng.range(-0.65, 0.65), col, depth - 1);
  }
  function fan(ctx, rng, x, y, size, col) {
    ctx.strokeStyle = col; ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + (i / 25 - 0.5) * 2.2;
      ctx.lineWidth = Math.max(0.7, size * 0.012);
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * size * 0.5 + rng.range(-1, 1) * size * 0.05, y + Math.sin(a) * size * 0.5, x + Math.cos(a) * size, y + Math.sin(a) * size * 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, size * 0.95, -Math.PI / 2 - 1.1, -Math.PI / 2 + 1.1); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function anemone(ctx, rng, x, y, size, col, tip, time) {
    for (let i = 0; i < 28; i++) {
      const a = -Math.PI / 2 + (i / 27 - 0.5) * 2.6;
      const sway = Math.sin(time * 1.2 + i * 0.4) * 0.15;
      const ex = x + Math.cos(a + sway) * size, ey = y + Math.sin(a + sway) * size * 0.8;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, size * 0.06); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * size * 0.6, y + Math.sin(a) * size * 0.3, ex, ey); ctx.stroke();
      ctx.fillStyle = tip; ctx.beginPath(); ctx.arc(ex, ey, Math.max(1, size * 0.045), 0, TAU); ctx.fill();
    }
  }
  function brain(ctx, rng, x, y, r, col) {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, C.rgba(C.lerp(col, [255, 255, 255], 0.3))); g.addColorStop(1, C.rgba(C.mul(col, 0.7)));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.75, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.rgba(C.mul(col, 0.6), 0.6); ctx.lineWidth = Math.max(0.7, r * 0.03);
    for (let i = 0; i < 6; i++) { ctx.beginPath(); for (let a = Math.PI; a <= TAU; a += 0.1) { const rr = r * (0.2 + i * 0.14) * (1 + 0.06 * Math.sin(a * 9 + i)); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.75; a === Math.PI ? ctx.moveTo(px, py) : ctx.lineTo(px, py); } ctx.stroke(); }
  }
  A.register({
    animated: true,
    id: 'reef', name: 'Coral Reef', category: 'Nature', blurb: 'A colourful garden under the sea',
    fx: { grain: 0.12, vignette: 0.3, glow: 0.2 },
    params: [
      P.select('look', 'Water', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(REEFS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('density', 'Corals', 0.4, 1.6, 1),
      P.range('fish', 'Fish', 0, 2, 1),
      P.range('rays', 'Sun rays', 0, 1.5, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = REEFS[rng.or(p.look, rng.pick(Object.keys(REEFS)), p.look)];
      const wcol = lk.water.map(C.hex), cor = lk.corals.map(C.hex);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h, [[0, C.rgba(wcol[2])], [0.45, C.rgba(wcol[1])], [1, C.rgba(wcol[0])]]);
      ctx.fillRect(0, 0, w, h);
      // light rays from the surface
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 9; i++) {
        const x = w * rng.range(-0.1, 1.1) + Math.sin(t.time * 0.3 + i) * u * 0.02, wd = u * rng.range(0.03, 0.1);
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.8);
        g.addColorStop(0, `rgba(255,255,255,${(0.16 * p.rays).toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - wd / 2, 0); ctx.lineTo(x + wd / 2, 0); ctx.lineTo(x + wd * 1.5 + u * 0.15, h * 0.8); ctx.lineTo(x + wd * 0.5 + u * 0.15, h * 0.8); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // distant reef silhouette
      const far = A.ridge(t, h * 0.55, u * 0.1, 1);
      ctx.fillStyle = C.rgba(C.lerp(wcol[1], wcol[0], 0.5));
      ctx.beginPath(); A.draw.smoothPath(ctx, far, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      // sandy floor
      const floorY = h * 0.66;
      const sand = ctx.createLinearGradient(0, floorY, 0, h);
      sand.addColorStop(0, C.rgba(C.lerp([230, 210, 170], wcol[1], 0.45))); sand.addColorStop(1, C.rgba(C.lerp([230, 210, 170], wcol[0], 0.4)));
      ctx.fillStyle = sand;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let i = 0; i <= 60; i++) { const x = (i / 60) * w; ctx.lineTo(x, floorY + noise.n2(x / u * 2, 4.4) * u * 0.02); }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      // corals along the floor
      const n = Math.round(34 * p.density * t.aspect);
      const items = [];
      for (let i = 0; i < n; i++) items.push({ x: rng.random() * w, kind: rng.weighted([['branch', 3], ['fan', 2], ['anemone', 2], ['brain', 2]]), s: u * rng.range(0.08, 0.22), c: rng.pick(cor), c2: rng.pick(cor), z: rng.random() });
      items.sort((a, b) => a.z - b.z);
      for (const it of items) {
        const y = floorY + it.z * (h - floorY) * 0.95;
        const s = it.s * (0.55 + it.z * 0.9);
        const col = C.lerp(it.c, wcol[1], 0.35 * (1 - it.z));
        if (it.kind === 'branch') branchCoral(ctx, rng, it.x, y, s * 0.55, -Math.PI / 2 + rng.range(-0.2, 0.2), C.rgba(col), 5);
        else if (it.kind === 'fan') fan(ctx, rng, it.x, y, s * 1.1, C.rgba(col));
        else if (it.kind === 'anemone') anemone(ctx, rng, it.x, y, s * 0.5, C.rgba(col), C.rgba(C.lerp(it.c2, [255, 255, 255], 0.4)), t.time);
        else brain(ctx, rng, it.x, y, s * 0.45, col);
      }
      // fish: small colourful schools and a few bigger ones
      const nf = Math.round(10 * p.fish * t.aspect);
      for (let i = 0; i < nf; i++) {
        const big = rng.chance(0.25);
        const x0 = rng.random() * w, y = h * rng.range(0.15, 0.6);
        const dir = rng.sign(), s = u * (big ? rng.range(0.014, 0.024) : rng.range(0.006, 0.011));
        const x = ((x0 + dir * t.time * u * 0.04 * (big ? 0.5 : 1)) % (w + s * 6) + w + s * 6) % (w + s * 6) - s * 3;
        const c1 = rng.pick(cor), c2 = rng.pick(cor);
        ctx.save(); ctx.translate(x, y + Math.sin(t.time + i) * u * 0.004); ctx.scale(dir, 1);
        ctx.fillStyle = C.rgba(c1); ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * (big ? 0.9 : 0.6), 0, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-s * 1.3, 0); ctx.lineTo(-s * 2.5, -s * 0.7); ctx.lineTo(-s * 2.5, s * 0.7); ctx.closePath(); ctx.fill();
        if (big) { ctx.fillStyle = C.rgba(c2); ctx.fillRect(-s * 0.4, -s * 0.85, s * 0.35, s * 1.7); }
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(s * 0.9, -s * 0.1, s * 0.15, 0, TAU); ctx.fill();
        ctx.restore();
      }
      // bubbles rising
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(0.7, u * 0.001);
      for (let i = 0; i < 40; i++) {
        const x = rng.random() * w, y0 = rng.random() * h, r = u * rng.range(0.002, 0.007);
        const y = ((y0 - t.time * u * 0.05) % h + h) % h;
        ctx.beginPath(); ctx.arc(x + Math.sin(t.time * 2 + i) * r, y, r, 0, TAU); ctx.stroke();
      }
    },
  });
})();

/* ============================ THUMBNAIL CHOICES ============================ */
// Hand-picked seeds and settings so each style's card shows it at its best.
(function () {
  const A = window.Aether;
  const picks = {
    flow: ['q7', {}],
    aura: ['thumb-b', { set: 'Iris' }],
    silk: ['thumb-a', { set: 'Orchid' }],
    watercolor: ['thumb-a', { palette: 'Tropical' }],
    lowpoly: ['r5', {}],
    blobs: ['bl5', { mat: 'pearl', look: 'Lilac' }],
    alpine: ['p2', {}],
    zen: ['z2', { look: 'Warm sand' }],
    patterns: ['hb', { kind: 'herringbone', palette: 'Autumn' }],
    topo: ['thumb-a', { look: 'Atlas' }],
    circles: ['thumb-a', { palette: 'Sunset' }],
    planet: ['m4', { rings: 'yes' }],
    moon: ['d4', {}],
    nebula: ['r8', {}],
  };
  for (const g of A.generators) if (!g.thumbSeed) g.thumbSeed = 'thumb-a';
  for (const id in picks) {
    const g = A.byId(id);
    if (g) { g.thumbSeed = picks[id][0]; g.thumbParams = picks[id][1]; }
  }
})();

/* ============================ FLOWER FIELDS ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const FIELDS = {
    'Lavender': { sky: ['#6f8fd0', '#e8c6d8', '#ffe3c2'], flower: ['#8a6cd1', '#a98ae0', '#6f4fb8'], gap: '#5a7a3a', far: '#9aa0c8', sun: '#fff1d6' },
    'Sunflowers': { sky: ['#4f8fd8', '#a8d4f2', '#fff3d0'], flower: ['#ffc21a', '#ffb000', '#ffd84a'], gap: '#4f6a2a', far: '#a8b880', sun: '#ffffff' },
    'Tulips': { sky: ['#7fb0e8', '#cfe6f6', '#fff6e8'], flower: ['#ff3d5a', '#ff8a3d', '#ffd23f', '#ff6fa8', '#ffffff'], gap: '#3f6a2a', far: '#9ab880', sun: '#ffffff' },
    'Poppies at dusk': { sky: ['#2c2a5a', '#c0608a', '#ffb070'], flower: ['#e8302a', '#ff5a3a', '#c41f2a'], gap: '#3a4a2a', far: '#8a6a7a', sun: '#ffe0b0' },
  };
  A.register({
    id: 'fields', name: 'Flower Fields', category: 'Nature', blurb: 'Rows of blooms running to the horizon',
    fx: { grain: 0.16, vignette: 0.2, glow: 0.2 },
    params: [
      P.select('look', 'Flowers', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(FIELDS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('rows', 'Rows', 8, 30, 16, 1),
      P.range('horizon', 'Horizon', 0.3, 0.6, 0.45),
      P.toggle('house', 'Farmhouse', true),
      P.toggle('tree', 'Lone tree', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = FIELDS[rng.or(p.look, rng.pick(Object.keys(FIELDS)), p.look)];
      const sky = lk.sky.map(C.hex), fl = lk.flower.map(C.hex), gap = C.hex(lk.gap), far = C.hex(lk.far), sun = C.hex(lk.sun);
      const hy = h * p.horizon;
      ctx.fillStyle = A.draw.vgrad(ctx, 0, hy, [[0, C.rgba(sky[0])], [0.6, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, hy + 2);
      const sx = w * rng.range(0.25, 0.75), sy = hy - h * rng.range(0.04, 0.16);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, u * 0.7);
      g.addColorStop(0, C.rgba(sun, 0.85)); g.addColorStop(0.08, C.rgba(sun, 0.5)); g.addColorStop(1, C.rgba(sun, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy);
      // soft clouds
      for (let i = 0; i < 5; i++) {
        const cx = rng.random() * w, cy = hy * rng.range(0.15, 0.6), cw = u * rng.range(0.25, 0.55);
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw / 2);
        cg.addColorStop(0, 'rgba(255,255,255,0.45)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.25); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cw / 2, 0, TAU); ctx.fill(); ctx.restore();
      }
      // distant tree line and hills
      const ridge = A.ridge(t, hy, u * 0.03, 0.5);
      ctx.fillStyle = C.rgba(far);
      ctx.beginPath(); A.draw.smoothPath(ctx, ridge, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 40 * t.aspect; i++) {
        const x = rng.random() * w, r = u * rng.range(0.006, 0.014);
        ctx.fillStyle = C.rgba(C.lerp(far, [40, 60, 40], 0.35)); ctx.beginPath(); ctx.arc(x, hy - r * 0.4, r, 0, TAU); ctx.fill();
      }
      // vanishing point near the sun for a strong perspective
      const vx = sx + rng.range(-0.15, 0.15) * w, vy = hy;
      // ground under the rows
      ctx.fillStyle = C.rgba(gap); ctx.fillRect(0, hy, w, h - hy);
      if (p.house) {
        const hx = w * rng.range(0.15, 0.85), hs = u * 0.035;
        ctx.fillStyle = C.rgba(C.lerp(far, [250, 245, 235], 0.5));
        ctx.fillRect(hx - hs, hy - hs * 0.9, hs * 2, hs * 0.9);
        ctx.fillStyle = C.rgba(C.lerp(far, [150, 60, 40], 0.6));
        ctx.beginPath(); ctx.moveTo(hx - hs * 1.15, hy - hs * 0.9); ctx.lineTo(hx, hy - hs * 1.6); ctx.lineTo(hx + hs * 1.15, hy - hs * 0.9); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.rgba(C.lerp(far, [40, 60, 40], 0.5));
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(hx + hs * (1.8 + i * 0.7), hy - hs * (0.7 + i * 0.1), hs * 0.4, hs * (0.9 + i * 0.15), 0, 0, TAU); ctx.fill(); }
      }
      // converging rows of flowers: each row a wedge from the vanishing point to the bottom edge
      const n = p.rows;
      const spread = w * 6;
      for (let r = 0; r < n; r++) {
        const x0 = vx - spread / 2 + (spread * (r + 0.18)) / n, x1 = vx - spread / 2 + (spread * (r + 0.82)) / n;
        // fill the row band with flower colour, darker toward the horizon
        const rg = ctx.createLinearGradient(0, hy, 0, h);
        const base = fl[r % fl.length];
        rg.addColorStop(0, C.rgba(C.lerp(base, far, 0.55))); rg.addColorStop(0.35, C.rgba(base)); rg.addColorStop(1, C.rgba(C.mul(base, 0.85)));
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(vx + (x0 - vx) * 0.002, vy); ctx.lineTo(x0, h); ctx.lineTo(x1, h); ctx.lineTo(vx + (x1 - vx) * 0.002, vy); ctx.closePath(); ctx.fill();
      }
      // individual blossoms in the foreground, getting bigger toward the bottom
      const blooms = Math.round(1400 * t.aspect);
      for (let i = 0; i < blooms; i++) {
        const k = Math.pow(rng.random(), 0.55);             // depth: 0 far .. 1 near
        const y = hy + (h - hy) * k;
        const rowF = rng.random() * n;
        const xAtBottom = vx - spread / 2 + (spread * (Math.floor(rowF) + 0.18 + 0.64 * (rowF % 1))) / n;
        const x = vx + (xAtBottom - vx) * k;
        if (x < -20 || x > w + 20) continue;
        const s = u * (0.002 + 0.02 * k * k);
        const c = fl[Math.floor(rowF) % fl.length];
        ctx.fillStyle = C.rgba(C.lerp(c, [255, 255, 255], rng.range(0, 0.25)));
        if (lk === FIELDS['Sunflowers'] && k > 0.55) {
          for (let pI = 0; pI < 10; pI++) { const a = (pI / 10) * TAU; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7 * 0.8, s * 0.45, s * 0.18, a, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#5a3a10'; ctx.beginPath(); ctx.arc(x, y, s * 0.42, 0, TAU); ctx.fill();
        } else if (lk === FIELDS['Lavender']) {
          ctx.beginPath(); ctx.ellipse(x, y - s, s * 0.35, s * 1.4, 0, 0, TAU); ctx.fill();
        } else { ctx.beginPath(); ctx.arc(x, y, s * 0.8, 0, TAU); ctx.fill(); }
      }
      if (p.tree) {
        const tx = rng.chance(0.5) ? w * rng.range(0.08, 0.22) : w * rng.range(0.78, 0.92);
        const ty = hy + (h - hy) * 0.03, ts = u * 0.1;
        const dark = C.rgba(C.lerp(far, [20, 30, 20], 0.7));
        ctx.fillStyle = dark; ctx.fillRect(tx - ts * 0.04, ty - ts * 0.55, ts * 0.08, ts * 0.57);
        for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(tx + rng.range(-0.35, 0.35) * ts, ty - ts * (0.6 + rng.range(0, 0.4)), ts * rng.range(0.22, 0.34), 0, TAU); ctx.fill(); }
      }
      A.draw.paper(ctx, t, 0.3);
    },
  });
})();

/* ============================ FIREWORKS ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const SHOWS = {
    'Festival': ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#ffffff', '#f72585'],
    'Gold & silver': ['#ffd27a', '#fff1c9', '#ffffff', '#ffb347', '#e8e8e8'],
    'Blue & white': ['#4cc9f0', '#ffffff', '#3a86ff', '#bde0fe', '#a0c4ff'],
    'Red & gold': ['#ff3b3b', '#ffd166', '#ff7b00', '#fff1c9'],
    'Neon': ['#ff2bd6', '#00f0ff', '#b6ff5c', '#ffe66d', '#8a5cff'],
  };
  function burst(ctx, rng, x, y, r, cols, kind, fade) {
    const n = kind === 'willow' ? 70 : kind === 'ring' ? 60 : 110;
    const c1 = rng.pick(cols), c2 = rng.pick(cols);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rng.range(-0.04, 0.04);
      const rr = kind === 'ring' ? r : r * Math.pow(rng.random(), 0.35);
      const droop = kind === 'willow' ? r * 0.55 : r * 0.12;
      const ex = x + Math.cos(a) * rr, ey = y + Math.sin(a) * rr * 0.92 + droop * Math.pow(rr / r, 2);
      const g = ctx.createLinearGradient(x, y, ex, ey);
      const col = rng.chance(0.5) ? c1 : c2;
      g.addColorStop(0, C.rgba(col, 0)); g.addColorStop(0.6, C.rgba(col, 0.35 * fade)); g.addColorStop(1, C.rgba(C.lerp(col, [255, 255, 255], 0.5), 0.95 * fade));
      ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.8, r * 0.012);
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * rr * 0.15, y + Math.sin(a) * rr * 0.15);
      ctx.quadraticCurveTo(x + Math.cos(a) * rr * 0.7, y + Math.sin(a) * rr * 0.65, ex, ey); ctx.stroke();
      // sparkle at the tip
      ctx.fillStyle = C.rgba([255, 255, 255], 0.9 * fade); ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.8, r * 0.012), 0, TAU); ctx.fill();
      if (kind === 'crackle' && rng.chance(0.4)) for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(ex + rng.gauss(0, r * 0.05), ey + rng.gauss(0, r * 0.05), Math.max(0.6, r * 0.006), 0, TAU); ctx.fill(); }
    }
    // glowing core
    const cg = ctx.createRadialGradient(x, y, 0, x, y, r * 0.9);
    cg.addColorStop(0, C.rgba(C.lerp(c1, [255, 255, 255], 0.6), 0.45 * fade)); cg.addColorStop(1, C.rgba(c1, 0));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, TAU); ctx.fill();
  }
  A.register({
    animated: true,
    id: 'fireworks', name: 'Fireworks', category: 'Abstract', blurb: 'Bursts of light over the water',
    fx: { grain: 0.12, vignette: 0.3, glow: 0.5 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SHOWS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('count', 'Bursts', 3, 16, 8, 1),
      P.range('size', 'Size', 0.5, 1.6, 1),
      P.toggle('city', 'City skyline', true),
      P.toggle('water', 'Reflection', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const cols = SHOWS[rng.or(p.look, rng.pick(Object.keys(SHOWS)), p.look)].map(C.hex);
      const hy = p.water ? h * 0.68 : h * 0.86;
      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, '#02030a'); sky.addColorStop(1, '#141a33');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, hy + 1);
      for (let i = 0; i < 250 * t.aspect; i++) { ctx.fillStyle = `rgba(255,255,255,${rng.range(0.1, 0.6)})`; ctx.beginPath(); ctx.arc(rng.random() * w, rng.random() * hy * 0.8, u * 0.0008, 0, TAU); ctx.fill(); }
      // smoke haze lit by the show
      for (let i = 0; i < 6; i++) {
        const x = rng.random() * w, y = hy * rng.range(0.35, 0.8), r = u * rng.range(0.2, 0.45);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, C.rgba(C.lerp(rng.pick(cols), [120, 120, 140], 0.6), 0.12)); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, hy);
      }
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const kinds = ['peony', 'peony', 'willow', 'ring', 'crackle'];
      for (let i = 0; i < p.count; i++) {
        const x = w * rng.range(0.08, 0.92), y = hy * rng.range(0.15, 0.7), r = u * rng.range(0.08, 0.2) * p.size;
        const kind = rng.pick(kinds);
        // in live mode each burst blooms and fades on its own cycle
        const period = 3 + (i % 4) * 0.7, phase = rng.random() * period;
        let fade = 1, grow = 1;
        if (t.time) { const ph = ((t.time + phase) % period) / period; grow = Math.min(1, ph * 4); fade = ph < 0.25 ? 1 : Math.max(0, 1 - (ph - 0.25) / 0.6); }
        if (fade > 0.01) burst(ctx, rng.fork('b' + i), x, y + (1 - grow) * r * 0.3, r * (0.3 + 0.7 * grow), cols, kind, fade);
        // rising trail below the burst
        ctx.strokeStyle = C.rgba(rng.pick(cols), 0.25 * fade); ctx.lineWidth = Math.max(0.8, u * 0.0015);
        ctx.beginPath(); ctx.moveTo(x + rng.range(-1, 1) * u * 0.02, hy); ctx.quadraticCurveTo(x, (hy + y) / 2, x, y + r * 0.2); ctx.stroke();
      }
      ctx.restore();
      if (p.city) {
        let x = 0;
        ctx.fillStyle = '#04050a';
        while (x < w) {
          const bw = u * rng.range(0.02, 0.06), bh = u * rng.range(0.03, 0.14) * (rng.chance(0.1) ? 2 : 1);
          ctx.fillRect(x, hy - bh, bw, bh + 1);
          for (let wy = hy - bh + bw * 0.2; wy < hy - bw * 0.1; wy += bw * 0.25) for (let wx = x + bw * 0.15; wx < x + bw * 0.85; wx += bw * 0.22) if (rng.chance(0.3)) { ctx.fillStyle = 'rgba(255,210,140,0.75)'; ctx.fillRect(wx, wy, bw * 0.08, bw * 0.1); ctx.fillStyle = '#04050a'; }
          x += bw + u * rng.range(0, 0.006);
        }
      }
      if (p.water) {
        const rh = h - hy;
        ctx.fillStyle = '#03040a'; ctx.fillRect(0, hy, w, rh);
        ctx.save(); ctx.translate(0, hy * 2); ctx.scale(1, -1); ctx.globalAlpha = 0.45;
        ctx.drawImage(ctx.canvas, 0, hy - rh, w, rh, 0, hy - rh, w, rh);
        ctx.restore();
        ctx.fillStyle = 'rgba(3,4,10,0.35)';
        for (let y = hy; y < h; y += Math.max(2, u * 0.004)) ctx.fillRect(0, y, w, Math.max(1, u * 0.0015));
      }
    },
  });
})();

/* ============================ WATERFALL ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const FALL_FS = `
uniform vec3 uSkyTop, uSkyLow, uRock, uMoss, uWater, uLight;
uniform float uWidth, uHeight, uMist, uLush, uX;
float rockTex(vec2 q, float side){
  // columnar joints (vertical blocks of slightly different shade), horizontal strata, fine grain
  float cw = 0.55;
  float cx = q.x / cw + 0.3 * gnoise(vec2(q.y * 0.4, side * 7.));
  float id = floor(cx);
  float fx = fract(cx);
  float joint = smoothstep(0.0, 0.06, fx) * smoothstep(1.0, 0.94, fx);
  float blockShade = 0.8 + 0.35 * hash12(vec2(id, side * 3.1 + uSeed.x * 9.));
  float strata = 0.85 + 0.15 * fbm(q * vec2(0.8, 6.) + uSeed.xy * 7., 4);
  float grain = 0.9 + 0.2 * gnoise(q * 40.);
  return blockShade * strata * grain * (0.55 + 0.45 * joint);
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float x = uv.x - uX, yy = uv.y;
  float poolY = -0.3;
  float lip = poolY + 0.25 + uHeight;                 // where the water goes over
  // sky and distant hills
  float y01 = fc.y / uRes.y;
  vec3 col = mix(uSkyLow, uSkyTop, smoothstep(0.45, 1., y01));
  col += uLight * 0.4 * exp(-length(uv - vec2(uX + 0.3, 0.42)) * 2.5);
  float far = lip + 0.015 + 0.05 * fbm(vec2(uv.x * 2.5, 1.), 4) * smoothstep(0., 0.3, abs(x));
  if (yy < far) {
    // the plateau the river comes from: rock with a green top, softened by distance
    vec3 plat = mix(uRock * rockTex(vec2(uv.x, yy) * 5., 2.), uMoss * 0.7, smoothstep(far - 0.02, far, yy) * uLush);
    col = mix(plat, uSkyLow, 0.35);
  }
  // the gorge: two cliffs whose inner faces open outward as they rise
  float open = uWidth * 0.55 + 0.75 * pow(max(yy - poolY, 0.), 1.25);
  float jag = 0.05 * fbm(vec2(yy * 7., uSeed.z * 9.), 5) + 0.02 * gnoise(vec2(yy * 30., 1.));
  float topL = lip + 0.06 + 0.1 * fbm(vec2(x * 2. + 3., 2.), 4) + 0.1 * smoothstep(-0.2, -0.9, x);
  float topR = lip + 0.05 + 0.1 * fbm(vec2(x * 2. + 9., 2.), 4) + 0.1 * smoothstep(0.2, 0.9, x);
  bool leftCliff = x < -open - jag && yy < topL;
  bool rightCliff = x > open + jag && yy < topR;
  // trees and shrubs along the cliff tops
  float vegL = topL + 0.035 * pow(max(0., gnoise(vec2(x * 28., 3.)) * 0.5 + 0.55), 1.5) * uLush + 0.01;
  float vegR = topR + 0.035 * pow(max(0., gnoise(vec2(x * 28., 8.)) * 0.5 + 0.55), 1.5) * uLush + 0.01;
  bool vegetation = (x < -open - jag && yy >= topL && yy < vegL) || (x > open + jag && yy >= topR && yy < vegR);
  if (vegetation) col = uMoss * (0.35 + 0.3 * gnoise(vec2(x, yy) * 90.));
  // back wall behind the fall, up to the lip
  bool inGorge = !leftCliff && !rightCliff && yy > poolY;
  if (inGorge && yy < lip + 0.06) {
    // hazy forested slopes deeper in the gorge
    float slope = lip - 0.05 + 0.06 * fbm(vec2(x * 4., 2.), 4) - abs(x) * 0.15;
    if (yy < slope) {
      float tree = gnoise(vec2(x * 60., yy * 20.)) * 0.5 + 0.5;
      vec3 fc2 = mix(uMoss * 0.55, uSkyLow, 0.45 + 0.35 * smoothstep(poolY, lip, yy));
      col = fc2 * (0.85 + 0.25 * tree);
    }
  }
  if (inGorge && yy < lip && yy > poolY && abs(x) < uWidth * 0.62) col *= 0.55;   // shadow cast by the falling water
  if (leftCliff || rightCliff) {
    float side = leftCliff ? -1. : 1.;
    vec2 q = vec2(x, yy) * 5.;
    vec3 rc = uRock * rockTex(q, side);
    // moss and ferns on ledges (where strata flatten)
    float ledge = smoothstep(0.1, 0.4, fbm(q * vec2(1.5, 7.) + 5. + side, 4) + uLush * 0.4 - 0.2);
    rc = mix(rc, uMoss * (0.7 + 0.5 * gnoise(q * 25.)), ledge * uLush);
    // light: the left cliff faces the sun, the right one is in shade; inner faces darker
    float edgeDist = abs(x) - open;
    rc *= (side < 0. ? 1.05 : 0.62) * (0.65 + 0.35 * smoothstep(0., 0.15, edgeDist));
    rc += uLight * 0.1 * (side < 0. ? 1. : 0.2) * smoothstep(0.1, 0.5, yy - poolY);
    // rim light along the top edge
    float top = side < 0. ? topL : topR;
    rc += uLight * 0.35 * smoothstep(0.012, 0., top - yy);
    col = rc;
  }
  // the fall: widens a little as it drops, bright streaks with darker gaps
  float fw = uWidth * 0.5 * (1. + 0.35 * (lip - yy) / max(lip - poolY, 0.01));
  if (yy < lip && yy > poolY && abs(x) < fw) {
    float u2 = x / fw;
    float fall = (lip - yy);
    float streaks = fbm(vec2(u2 * 9., fall * 2. - uTime * 1.6), 5);
    float fine = gnoise(vec2(u2 * 60., fall * 10. - uTime * 4.));
    float bright = 0.55 + 0.45 * smoothstep(-0.25, 0.3, streaks) + 0.12 * fine;
    vec3 wc = mix(uWater * 0.8, vec3(0.97, 0.99, 1.), bright);
    wc *= 0.7 + 0.3 * smoothstep(1., 0.6, abs(u2));
    float edge = smoothstep(1., 0.85, abs(u2) + 0.15 * gnoise(vec2(fall * 8., u2 * 2.)));
    // the lip: water curls over the edge
    wc += vec3(0.15) * smoothstep(0.03, 0., fall);
    col = mix(col, wc, edge);
  }
  // pool with ripples and foam
  if (yy <= poolY) {
    float d = poolY - yy;
    vec2 pp = vec2(x * 2.5 / (0.15 + d * 2.), d * 16. - uTime * 0.5);
    float rip = fbm(pp + uSeed.xy * 5., 5);
    vec3 pc = mix(uWater * 0.5, uSkyLow * 0.5, 0.35) + 0.12 * rip;
    // reflection of the bright fall
    pc += vec3(0.25) * exp(-pow(x / (uWidth * 0.7), 2.)) * exp(-d * 6.) * (0.6 + 0.4 * rip);
    float foam = smoothstep(0.12, 0., d) * smoothstep(uWidth * 1.6, 0., abs(x)) * (0.6 + 0.4 * rip);
    pc = mix(pc, vec3(0.96), foam);
    col = pc;
  }
  // mist billowing up from the impact
  float mist = exp(-pow((yy - poolY - 0.04) / 0.16, 2.)) * exp(-pow(x / (uWidth * 1.8 + 0.12), 2.)) * uMist;
  mist *= 0.6 + 0.6 * fbm(vec2(x * 5., yy * 5. - uTime * 0.4) + 7., 4);
  col = mix(col, vec3(0.93, 0.96, 0.98), clamp(mist, 0., 0.8));
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const FALLS = {
    'Jungle': { top: '#9fd0f2', low: '#e6f2e8', rock: '#4a4038', moss: '#3f7a2a', water: '#7ab8c8', light: '#fff4d6' },
    'Misty morning': { top: '#c8d6e0', low: '#eef2f2', rock: '#5a5a5c', moss: '#5a7a52', water: '#a8c8d0', light: '#ffffff' },
    'Golden hour': { top: '#f2b070', low: '#ffe0b8', rock: '#5a3a2a', moss: '#6a7a2a', water: '#d0b090', light: '#ffd08a' },
    'Icelandic': { top: '#8aa8c8', low: '#dfe6ec', rock: '#2a2a2e', moss: '#4f7a3a', water: '#b8d8e8', light: '#ffffff' },
  };
  A.register({
    animated: true,
    id: 'waterfall', name: 'Waterfall', category: 'Nature', blurb: 'A cascade between mossy cliffs',
    fx: { grain: 0.12, vignette: 0.3 },
    params: [
      P.select('look', 'Setting', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(FALLS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('width', 'Width', 0.04, 0.3, 0.12),
      P.range('height', 'Height', 0.15, 0.45, 0.32),
      P.range('mist', 'Mist', 0, 1.5, 0.9),
      P.range('lush', 'Moss', 0, 1, 0.7),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = FALLS[rng.or(p.look, rng.pick(Object.keys(FALLS)), p.look)];
      await t.shade(FALL_FS, {
        uSkyTop: f(lk.top), uSkyLow: f(lk.low), uRock: f(lk.rock), uMoss: f(lk.moss), uWater: f(lk.water), uLight: f(lk.light),
        uWidth: p.width, uHeight: p.height, uMist: p.mist, uLush: p.lush, uX: rng.range(-0.12, 0.12) * t.aspect,
      });
    },
  });
})();
