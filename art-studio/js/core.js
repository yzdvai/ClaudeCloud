/* Aether — core engine: seeded randomness, noise, palettes, shader renderer, render pipeline. */
(function () {
  'use strict';
  const A = (window.Aether = window.Aether || {});
  A.VERSION = '1.5';
  A.generators = [];
  A.register = (g) => { g.gl = /\.shade\(/.test(String(g.render)); A.generators.push(g); return g; };
  A.byId = (id) => A.generators.find((g) => g.id === id);

  /* ---------- seeded random ---------- */
  function hashString(str) {
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0; i < str.length; i++) {
      const k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
  }
  function sfc32(a, b, c, d) {
    return function () {
      a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
      let t = (a + b) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      d = (d + 1) | 0;
      t = (t + d) | 0;
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
  }
  A.rng = function (seed) {
    const s = hashString(String(seed));
    const r = sfc32(s[0], s[1], s[2], s[3]);
    for (let i = 0; i < 12; i++) r();
    const R = {
      random: r,
      range: (a, b) => a + (b - a) * r(),
      int: (a, b) => Math.floor(a + (b - a + 1) * r()),
      pick: (arr) => arr[Math.floor(r() * arr.length)],
      chance: (p) => r() < p,
      sign: () => (r() < 0.5 ? -1 : 1),
      gauss: (m = 0, s = 1) => {
        let u = 0, v = 0;
        while (u === 0) u = r();
        while (v === 0) v = r();
        return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      },
      weighted: (items) => { // [[value, weight], ...]
        let tot = 0; for (const it of items) tot += it[1];
        let x = r() * tot;
        for (const it of items) { if ((x -= it[1]) <= 0) return it[0]; }
        return items[items.length - 1][0];
      },
      shuffle: (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      fork: (label) => A.rng(seed + '/' + label),
      // 'auto' settings: the random choice is always drawn, so picking a value by hand changes nothing else
      or: (v, drawn, alt) => (v === 'auto' ? drawn : alt),
    };
    return R;
  };
  A.newSeed = () => {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    let s = '';
    const buf = new Uint32Array(6);
    (window.crypto || window.msCrypto).getRandomValues(buf);
    for (let i = 0; i < 6; i++) s += chars[buf[i] % chars.length];
    return s;
  };

  /* ---------- simplex noise (seeded) ---------- */
  A.makeNoise = function (rand) {
    const grad3 = new Float32Array([1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1]);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    const perm = new Uint8Array(512), pm12 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }
    const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6, F3 = 1 / 3, G3 = 1 / 6;
    function n2(xin, yin) {
      let n0 = 0, n1 = 0, n2v = 0;
      const s = (xin + yin) * F2;
      const i = Math.floor(xin + s), j = Math.floor(yin + s);
      const t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      let i1, j1;
      if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 > 0) { const g = pm12[ii + perm[jj]] * 3; t0 *= t0; n0 = t0 * t0 * (grad3[g] * x0 + grad3[g + 1] * y0); }
      let t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 > 0) { const g = pm12[ii + i1 + perm[jj + j1]] * 3; t1 *= t1; n1 = t1 * t1 * (grad3[g] * x1 + grad3[g + 1] * y1); }
      let t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 > 0) { const g = pm12[ii + 1 + perm[jj + 1]] * 3; t2 *= t2; n2v = t2 * t2 * (grad3[g] * x2 + grad3[g + 1] * y2); }
      return 70 * (n0 + n1 + n2v);
    }
    function n3(xin, yin, zin) {
      let n0 = 0, n1 = 0, n2v = 0, n3v = 0;
      const s = (xin + yin + zin) * F3;
      const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
      const t = (i + j + k) * G3;
      const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
      const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
      const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
      const ii = i & 255, jj = j & 255, kk = k & 255;
      let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
      if (t0 > 0) { const g = pm12[ii + perm[jj + perm[kk]]] * 3; t0 *= t0; n0 = t0 * t0 * (grad3[g] * x0 + grad3[g + 1] * y0 + grad3[g + 2] * z0); }
      let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
      if (t1 > 0) { const g = pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3; t1 *= t1; n1 = t1 * t1 * (grad3[g] * x1 + grad3[g + 1] * y1 + grad3[g + 2] * z1); }
      let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
      if (t2 > 0) { const g = pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3; t2 *= t2; n2v = t2 * t2 * (grad3[g] * x2 + grad3[g + 1] * y2 + grad3[g + 2] * z2); }
      let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
      if (t3 > 0) { const g = pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3; t3 *= t3; n3v = t3 * t3 * (grad3[g] * x3 + grad3[g + 1] * y3 + grad3[g + 2] * z3); }
      return 32 * (n0 + n1 + n2v + n3v);
    }
    function fbm2(x, y, oct = 5, lac = 2, gain = 0.5) {
      let a = 1, f = 1, s = 0, n = 0;
      for (let i = 0; i < oct; i++) { s += a * n2(x * f, y * f); n += a; a *= gain; f *= lac; }
      return s / n;
    }
    function fbm3(x, y, z, oct = 5, lac = 2, gain = 0.5) {
      let a = 1, f = 1, s = 0, n = 0;
      for (let i = 0; i < oct; i++) { s += a * n3(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
      return s / n;
    }
    return { n2, n3, fbm2, fbm3 };
  };

  /* ---------- color helpers ---------- */
  const C = (A.color = {});
  C.hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  C.toHex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  C.lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  C.rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
  C.f = (c) => [c[0] / 255, c[1] / 255, c[2] / 255]; // to 0..1 floats for shaders
  C.mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  C.ramp = (stops, t) => { // stops: array of rgb arrays evenly spaced
    t = Math.max(0, Math.min(1, t)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    return C.lerp(stops[i], stops[i + 1], t - i);
  };
  C.hsl = (h, s, l) => { // h 0..360, s,l 0..1 -> rgb 0..255
    h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
  };
  C.lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

  /* Curated palettes for the art styles: [background, ...inks] */
  A.palettes = {
    'Riviera':     ['#f3ede2', '#0f4c5c', '#e36414', '#fb8b24', '#9a031e', '#5f0f40'],
    'Nordic':      ['#eceae4', '#2b3a42', '#3f5765', '#bdd4de', '#ff5035', '#efefef'],
    'Sakura':      ['#fbf4f1', '#f6bdc0', '#f1959b', '#ea4c89', '#3c2a4d', '#8fb9a8'],
    'Kyoto':       ['#efe6d5', '#1d1d1b', '#b6312d', '#d9a441', '#3d5a6c', '#7d8b5a'],
    'Lagoon':      ['#e8f1ef', '#05668d', '#028090', '#00a896', '#02c39a', '#f0f3bd'],
    'Ember':       ['#140d0b', '#ff4d00', '#ff9e00', '#ffd166', '#7a1f1f', '#3d1308'],
    'Midnight':    ['#0b0d17', '#3a86ff', '#8338ec', '#ff006e', '#fb5607', '#ffbe0b'],
    'Desert':      ['#f2e3c9', '#c1666b', '#d4b483', '#48a9a6', '#4281a4', '#e4dfda'],
    'Forest':      ['#e9ede4', '#283618', '#606c38', '#dda15e', '#bc6c25', '#fefae0'],
    'Bauhaus':     ['#f0ebe0', '#1c1c1c', '#d7263d', '#f2b134', '#1b4e9b', '#ece5d8'],
    'Candy':       ['#fff7f0', '#ff99c8', '#fcf6bd', '#d0f4de', '#a9def9', '#e4c1f9'],
    'Ocean Deep':  ['#06141b', '#11212d', '#253745', '#4a5c6a', '#9ba8ab', '#ccd0cf'],
    'Autumn':      ['#f6eee3', '#6b2d1a', '#a44a3f', '#d4a373', '#e9c46a', '#2a3d45'],
    'Aurora':      ['#0a1020', '#00f5d4', '#00bbf9', '#9b5de5', '#f15bb5', '#fee440'],
    'Ink':         ['#f4f0e8', '#111111', '#2e2e2e', '#5a5a5a', '#8c8c8c', '#c2402f'],
    'Sunset':      ['#2b1b3d', '#ff7b54', '#ffb26b', '#ffd56f', '#939b62', '#c74b50'],
    'Mint Cream':  ['#f7f9f3', '#2f4858', '#33658a', '#86bbd8', '#f6ae2d', '#f26419'],
    'Monochrome':  ['#efefef', '#121212', '#3a3a3a', '#6b6b6b', '#a3a3a3', '#d6d6d6'],
    'Tropical':    ['#fdf6e3', '#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#073b4c'],
    'Lavender':    ['#f4f1fa', '#4a4e69', '#9a8c98', '#c9ada7', '#22223b', '#e9d8a6'],
  };
  A.paletteNames = Object.keys(A.palettes);
  A.getPalette = (name, rng) => {
    const drawn = rng.pick(A.paletteNames);
    if (!name || name === 'auto' || !A.palettes[name]) name = drawn;
    const p = A.palettes[name].map(C.hex);
    return { name, bg: p[0], inks: p.slice(1), all: p };
  };

  /* ---------- WebGL shader renderer (tiled, so any size works) ---------- */
  const GLSL_HEADER = `#version 300 es
precision highp float;
uniform vec2 uRes;      // full image size in pixels
uniform vec2 uOff;      // tile offset in pixels (GL coords)
uniform vec4 uSeed;     // random values 0..1
uniform float uTime;    // seconds, for live animation (0 for still pictures)
out vec4 fragColor;
#define PI 3.14159265359
#define TAU 6.28318530718
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
// gradient noise 2D, range about -0.7..0.7
float gnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec2 ga = hash22(i) * 2. - 1., gb = hash22(i + vec2(1, 0)) * 2. - 1., gc = hash22(i + vec2(0, 1)) * 2. - 1., gd = hash22(i + vec2(1, 1)) * 2. - 1.;
  return mix(mix(dot(ga, f), dot(gb, f - vec2(1, 0)), u.x), mix(dot(gc, f - vec2(0, 1)), dot(gd, f - vec2(1, 1)), u.x), u.y);
}
float gnoise3(vec3 p){
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G3(o) dot(hash33(i + o) * 2. - 1., f - o)
  return mix(mix(mix(G3(vec3(0,0,0)), G3(vec3(1,0,0)), u.x), mix(G3(vec3(0,1,0)), G3(vec3(1,1,0)), u.x), u.y),
             mix(mix(G3(vec3(0,0,1)), G3(vec3(1,0,1)), u.x), mix(G3(vec3(0,1,1)), G3(vec3(1,1,1)), u.x), u.y), u.z);
}
// value noise with analytic derivatives: x = value (-1..1), yz = derivative
vec3 noised(vec2 x){
  vec2 p = floor(x), f = fract(x);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec2 du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = hash12(p), b = hash12(p + vec2(1, 0)), c = hash12(p + vec2(0, 1)), d = hash12(p + vec2(1, 1));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(-1. + 2. * (a + k1 * u.x + k2 * u.y + k4 * u.x * u.y), 2. * du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}
const mat2 ROT2 = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p, int oct){ float s = 0., a = 0.5; for (int i = 0; i < 12; i++){ if (i >= oct) break; s += a * gnoise(p); p = ROT2 * p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm3(vec3 p, int oct){ float s = 0., a = 0.5; for (int i = 0; i < 10; i++){ if (i >= oct) break; s += a * gnoise3(p); p = p * 2.02 + vec3(11.3, 7.1, 3.7); a *= 0.5; } return s; }
float ridged(vec2 p, int oct){ float s = 0., a = 0.5; for (int i = 0; i < 12; i++){ if (i >= oct) break; float n = 1. - abs(gnoise(p) * 1.6); s += a * n * n; p = ROT2 * p * 2.05 + 9.7; a *= 0.5; } return s; }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.); }
vec3 sat(vec3 c, float s){ float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return mix(vec3(l), c, s); }
float pxSize(){ return 1. / uRes.y; }
// soft, resolution-aware star: energy preserved when the star is smaller than a pixel
float starShape(float d, float r){ float s = max(r, pxSize() * 0.75); return exp(-d * d / (s * s)) * (r * r) / (s * s); }
// layered procedural star field, uv in "height units"
vec3 starField(vec2 uv, float density, float bright, float seed){
  vec3 col = vec3(0.);
  for (int L = 0; L < 4; L++){
    float fl = float(L);
    float cell = mix(0.06, 0.012, fl / 3.) / sqrt(max(density, 0.05));
    vec2 g = uv / cell;
    vec2 id = floor(g);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 cid = id + vec2(x, y);
      vec3 h = hash32(cid + seed * 17.13 + fl * 91.7);
      vec2 pos = (cid + 0.15 + 0.7 * h.xy) * cell;
      float mag = pow(h.z, mix(5., 12., fl / 3.));
      float r = cell * mix(0.006, 0.05, mag) * (0.6 + 0.4 * h.x);
      float d = length(uv - pos);
      float b = starShape(d, r) * (0.6 + 4.5 * mag) * bright;
      float tint = hash12(cid * 3.7 + fl);
      vec3 sc = tint < 0.33 ? vec3(0.72, 0.82, 1.) : (tint < 0.8 ? vec3(1., 0.98, 0.94) : vec3(1., 0.82, 0.62));
      col += sc * b;
    }
  }
  return col;
}
vec3 dither(vec2 fc){ return (hash32(fc + fract(uSeed.xy) * 100.) - 0.5) / 255.; }
`;
  A.GLSL_HEADER = GLSL_HEADER;

  const GL = { canvas: null, gl: null, progs: new Map(), buf: null, lost: false };
  function getGL() {
    if (GL.gl && !GL.lost && !GL.gl.isContextLost()) return GL.gl;
    GL.canvas = document.createElement('canvas');
    GL.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); GL.lost = true; });
    const gl = GL.canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false, alpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available in this browser.');
    GL.gl = gl; GL.lost = false; GL.progs = new Map();
    GL.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, GL.buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    return gl;
  }
  A.hasWebGL2 = () => { try { getGL(); return true; } catch (e) { return false; } };
  function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lines = src.split('\n');
      const m = /ERROR: \d+:(\d+)/.exec(log || '');
      const ctx = m ? lines.slice(Math.max(0, +m[1] - 3), +m[1] + 2).join('\n') : '';
      throw new Error('Shader compile error: ' + log + '\n' + ctx);
    }
    return s;
  }
  function program(gl, frag) {
    if (GL.progs.has(frag)) return GL.progs.get(frag);
    const vs = compile(gl, gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }');
    const fs = compile(gl, gl.FRAGMENT_SHADER, GLSL_HEADER + frag);
    const pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs);
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('Shader link error: ' + gl.getProgramInfoLog(pr));
    const entry = { pr, locs: new Map() };
    GL.progs.set(frag, entry);
    return entry;
  }
  function setUniform(gl, entry, name, v, texUnits) {
    let loc = entry.locs.get(name);
    if (loc === undefined) { loc = gl.getUniformLocation(entry.pr, name); entry.locs.set(name, loc); }
    if (loc === null) return;
    if (v && v.tex) { // a texture uploaded for this shade call
      const unit = texUnits.indexOf(v.tex);
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex);
      gl.uniform1i(loc, unit);
      return;
    }
    if (typeof v === 'number') gl.uniform1f(loc, v);
    else if (typeof v === 'boolean') gl.uniform1f(loc, v ? 1 : 0);
    else if (v.length === 2) gl.uniform2fv(loc, v);
    else if (v.length === 3) gl.uniform3fv(loc, v);
    else if (v.length === 4) gl.uniform4fv(loc, v);
    else if (v.length === 9) gl.uniformMatrix3fv(loc, false, v);
    else gl.uniform1fv(loc, v); // float arrays (uniform float x[N])
  }
  /** Render a fragment shader over the whole image into a 2D context, tile by tile. */
  A.shade = async function (ctx, frag, uniforms, job) {
    const gl = getGL();
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const entry = program(gl, frag);
    const tile = Math.min(job.tile || 1024, 2048);
    const nx = Math.ceil(W / tile), ny = Math.ceil(H / tile);
    const total = nx * ny;
    let done = 0;
    // canvases passed as uniforms become textures (sampled with v = 0 at the bottom, like gl_FragCoord)
    const texUnits = [], u2 = {};
    for (const k in uniforms) {
      const v = uniforms[k];
      if (v && (v instanceof HTMLCanvasElement || (window.ImageBitmap && v instanceof ImageBitmap))) {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        texUnits.push(tex); u2[k] = { tex };
      } else u2[k] = v;
    }
    uniforms = u2;
    try {
    for (let ty = 0; ty < ny; ty++) {
      for (let tx = 0; tx < nx; tx++) {
        if (job.cancelled()) return;
        const x0 = tx * tile, y0 = ty * tile;
        const tw = Math.min(tile, W - x0), th = Math.min(tile, H - y0);
        if (GL.canvas.width !== tw || GL.canvas.height !== th) { GL.canvas.width = tw; GL.canvas.height = th; }
        gl.viewport(0, 0, tw, th);
        gl.useProgram(entry.pr);
        gl.bindBuffer(gl.ARRAY_BUFFER, GL.buf);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        setUniform(gl, entry, 'uRes', [W, H]);
        setUniform(gl, entry, 'uOff', [x0, H - y0 - th]);
        for (const k in uniforms) setUniform(gl, entry, k, uniforms[k], texUnits);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        ctx.save();
        ctx.globalCompositeOperation = job.composite || 'source-over';
        ctx.drawImage(GL.canvas, 0, 0, tw, th, x0, y0, tw, th);
        ctx.restore();
        done++;
        if (total > 1) { job.progress(done / total); await job.yield(); }
      }
    }
    } finally { for (const tex of texUnits) gl.deleteTexture(tex); }
  };

  /* ---------- 2D drawing helpers ---------- */
  const D = (A.draw = {});
  D.smoothPath = (ctx, pts, closed) => { // Catmull-Rom through points
    const n = pts.length; if (n < 2) return;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const a = closed || i > 0 ? p0 : p1, d = closed || i < n - 2 ? p3 : p2;
      ctx.bezierCurveTo(p1[0] + (p2[0] - a[0]) / 6, p1[1] + (p2[1] - a[1]) / 6, p2[0] - (d[0] - p1[0]) / 6, p2[1] - (d[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) ctx.closePath();
  };
  D.vgrad = (ctx, y0, y1, stops) => { // stops: [[t, css], ...]
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  };
  /** Paper texture: subtle fibres and speckles, drawn with multiply. */
  D.paper = (ctx, t, strength = 1) => {
    const { w, h, rng, u } = t;
    const tex = document.createElement('canvas');
    const ts = 256; tex.width = tex.height = ts;
    const tc = tex.getContext('2d');
    const id = tc.createImageData(ts, ts);
    for (let i = 0; i < id.data.length; i += 4) { const v = 235 + rng.random() * 20; id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v - 4; id.data[i + 3] = 255; }
    tc.putImageData(id, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.35 * strength;
    const pat = ctx.createPattern(tex, 'repeat');
    const sc = Math.max(1, u / 1400);
    pat.setTransform && pat.setTransform(new DOMMatrix().scale(sc));
    ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.05 * strength;
    ctx.strokeStyle = '#6b5a40'; ctx.lineWidth = Math.max(0.5, u * 0.0006);
    const fib = 1600;
    for (let i = 0; i < fib; i++) {
      const x = rng.random() * w, y = rng.random() * h, a = rng.random() * Math.PI, l = u * rng.range(0.004, 0.02);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    ctx.restore();
  };

  /* ---------- finishing touches ---------- */
  function colorAdjust(ctx, w, h, fx) {
    const br = fx.bright || 0, co = fx.contrast || 0, sa = fx.sat || 0, wa = fx.warm || 0;
    if (!br && !co && !sa && !wa) return;
    const expo = Math.pow(2, br * 0.9), con = 1 + co * 0.6, sat = 1 + sa, warm = wa * 22;
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = (i * expo - 128) * con + 128;
    const strip = 256;
    for (let y = 0; y < h; y += strip) {
      const hh = Math.min(strip, h - y);
      const id = ctx.getImageData(0, y, w, hh), d = id.data;
      for (let k = 0; k < d.length; k += 4) {
        let r = lut[d[k]] + warm, g = lut[d[k + 1]] + warm * 0.25, b = lut[d[k + 2]] - warm;
        if (sat !== 1) { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = l + (r - l) * sat; g = l + (g - l) * sat; b = l + (b - l) * sat; }
        d[k] = r; d[k + 1] = g; d[k + 2] = b;
      }
      ctx.putImageData(id, 0, y);
    }
  }
  function bloom(ctx, w, h, amount) {
    if (!(amount > 0)) return;
    const mk = (cw, ch) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(cw)); c.height = Math.max(2, Math.round(ch)); return c; };
    const a = mk(w / 6, h / 6), ax = a.getContext('2d', { willReadFrequently: true });
    ax.imageSmoothingQuality = 'high';
    ax.drawImage(ctx.canvas, 0, 0, a.width, a.height);
    // keep only the bright parts
    const id = ax.getImageData(0, 0, a.width, a.height), d = id.data;
    for (let k = 0; k < d.length; k += 4) {
      const l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
      const f = Math.max(0, (l - 0.55) / 0.45);
      d[k] *= f; d[k + 1] *= f; d[k + 2] *= f;
    }
    ax.putImageData(id, 0, 0);
    // blur by repeated down- and up-scaling, then add two radii of glow
    const b1 = mk(a.width / 4, a.height / 4), b2 = mk(a.width / 16, a.height / 16);
    b1.getContext('2d').drawImage(a, 0, 0, b1.width, b1.height);
    b2.getContext('2d').drawImage(b1, 0, 0, b2.width, b2.height);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = Math.min(1, amount * 0.9); ctx.drawImage(b1, 0, 0, w, h);
    ctx.globalAlpha = Math.min(1, amount * 0.7); ctx.drawImage(b2, 0, 0, w, h);
    ctx.restore();
  }
  const FONTS = {
    serif: '600 {s}px "Playfair Display", "Iowan Old Style", Georgia, serif',
    sans: '600 {s}px Outfit, "Helvetica Neue", Arial, sans-serif',
    script: 'italic 500 {s}px "Snell Roundhand", "Segoe Script", "Brush Script MT", cursive',
    mono: '500 {s}px "SF Mono", Menlo, Consolas, monospace',
    display: '800 {s}px Outfit, Impact, "Arial Black", sans-serif',
  };
  A.textFonts = Object.keys(FONTS);
  function drawText(ctx, w, h, fx) {
    const text = (fx.text || '').trim();
    if (!text) return;
    const u = Math.min(w, h);
    const size = Math.max(8, u * (fx.textSize || 0.06));
    const font = FONTS[fx.textFont] || FONTS.serif;
    ctx.save();
    ctx.font = font.replace('{s}', size.toFixed(1));
    if (fx.textFont === 'display') ctx.letterSpacing = (size * 0.04).toFixed(1) + 'px';
    // wrap to about 80% of the width
    const maxW = w * 0.8, lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const tryL = line ? line + ' ' + word : word;
        if (ctx.measureText(tryL).width > maxW && line) { lines.push(line); line = word; } else line = tryL;
      }
      lines.push(line);
    }
    const lh = size * 1.18, block = lh * lines.length;
    const pos = fx.textPos || 'center';
    let y0 = pos === 'top' ? h * 0.12 : pos === 'bottom' ? h * 0.88 - block : pos === 'lock' ? h * 0.3 : (h - block) / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const dark = fx.textColor === 'dark';
    ctx.fillStyle = dark ? 'rgba(20,18,16,0.92)' : 'rgba(255,255,255,0.95)';
    ctx.shadowColor = dark ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = size * 0.35; ctx.shadowOffsetY = size * 0.04;
    lines.forEach((l, i) => ctx.fillText(l, w / 2, y0 + i * lh));
    ctx.restore();
  }
  A.finish = function (ctx, w, h, fx, rng) {
    colorAdjust(ctx, w, h, fx);
    bloom(ctx, w, h, fx.glow || 0);
    if (fx.vignette > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${0.85 * fx.vignette})`);
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.5; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
    if (fx.grain > 0) {
      const ts = 512, tex = document.createElement('canvas'); tex.width = tex.height = ts;
      const tc = tex.getContext('2d'); const id = tc.createImageData(ts, ts);
      const r = rng.random;
      for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 120; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
      tc.putImageData(id, 0, 0);
      ctx.save();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = 0.55 * fx.grain;
      const pat = ctx.createPattern(tex, 'repeat');
      const sc = Math.max(1, Math.min(w, h) / 1800);
      if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(sc));
      ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    drawText(ctx, w, h, fx);
  };

  /* ---------- render pipeline ---------- */
  let jobCounter = 0;
  /**
   * Render a generator into a canvas.
   * opts: { gen, seed, params, fx, w, h, canvas, onProgress, isCancelled }
   */
  A.render = async function (opts) {
    const { gen, seed, w, h } = opts;
    const canvas = opts.canvas || document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: false });
    if (!ctx) throw new Error('Could not create a ' + w + '×' + h + ' canvas (too large for this device).');
    const params = A.resolveParams(gen, opts.params);
    const rng = A.rng(gen.id + ':' + seed);
    const id = ++jobCounter;
    let lastYield = performance.now();
    const job = {
      id,
      cancelled: () => (opts.isCancelled ? opts.isCancelled() : false),
      progress: (f) => opts.onProgress && opts.onProgress(f),
      yield: async () => { const now = performance.now(); if (now - lastYield > 30) { await new Promise((r) => setTimeout(r, 0)); lastYield = performance.now(); } },
    };
    const t = {
      w, h, u: Math.min(w, h), U: Math.max(w, h), aspect: w / h,
      rng, noise: A.makeNoise(rng.fork('noise').random), params, seed, job, ctx,
      time: opts.time || 0,
      shade: (frag, uniforms, o = {}) => A.shade(ctx, frag, Object.assign({ uSeed: [rng.random(), rng.random(), rng.random(), rng.random()], uTime: opts.time || 0 }, uniforms), Object.assign({}, job, o, { progress: (f) => job.progress(o.from !== undefined ? o.from + (o.to - o.from) * f : f) })),
      seedVec: () => [rng.random(), rng.random(), rng.random(), rng.random()],
    };
    ctx.save();
    await gen.render(ctx, t, params);
    ctx.restore();
    if (job.cancelled()) return null;
    const fx = opts.fx || {};
    if (fx.text && document.fonts && document.fonts.load) {
      // make sure the chosen web font is ready, or fall back quietly after a moment
      try { await Promise.race([document.fonts.load('600 40px "Playfair Display"'), document.fonts.load('600 40px Outfit'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* offline: system fonts */ }
    }
    if (A.applyEffect && fx.effect && fx.effect !== 'none') {
      ctx.save();
      await A.applyEffect(ctx, w, h, fx, rng.fork('effect'), job);
      ctx.restore();
      if (job.cancelled()) return null;
    }
    A.finish(ctx, w, h, fx, rng.fork('finish'));
    return canvas;
  };

  A.resolveParams = function (gen, given) {
    const out = {};
    for (const p of gen.params || []) out[p.key] = given && given[p.key] !== undefined ? given[p.key] : p.default;
    return out;
  };

  /** Pick a random but tasteful set of parameter values ("surprise me"). */
  A.randomParams = function (gen, rng) {
    const out = {};
    for (const p of gen.params || []) {
      if (p.type === 'range') {
        const lo = p.min + (p.max - p.min) * 0.15, hi = p.max - (p.max - p.min) * 0.15;
        let v = rng.range(lo, hi);
        if (p.step) v = Math.round(v / p.step) * p.step;
        out[p.key] = +v.toFixed(4);
      } else if (p.type === 'select') {
        out[p.key] = rng.pick(p.options).value;
      } else if (p.type === 'toggle') out[p.key] = rng.chance(0.5);
      else out[p.key] = p.default;
    }
    return out;
  };

  /** Common parameter builders */
  A.P = {
    range: (key, label, min, max, def, step = 0.01, hint) => ({ type: 'range', key, label, min, max, default: def, step, hint }),
    select: (key, label, options, def) => ({ type: 'select', key, label, options: options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)), default: def }),
    toggle: (key, label, def) => ({ type: 'toggle', key, label, default: def }),
    palette: (def = 'auto') => ({ type: 'select', key: 'palette', label: 'Colors', options: [{ value: 'auto', label: 'Surprise me' }].concat(A.paletteNames.map((n) => ({ value: n, label: n }))), default: def, palette: true }),
  };
})();
