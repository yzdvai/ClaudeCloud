/* Aether — Space generators */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));

  /* A bright foreground star with soft glow and diffraction spikes. */
  A.draw.brightStar = function (ctx, x, y, size, rgb, spikes = 4, angle = 0) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, size * 6);
    g.addColorStop(0, C.rgba([255, 255, 255], 1));
    g.addColorStop(0.04, C.rgba(rgb, 0.9));
    g.addColorStop(0.18, C.rgba(rgb, 0.22));
    g.addColorStop(1, C.rgba(rgb, 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, size * 6, 0, Math.PI * 2); ctx.fill();
    const nSp = size < Math.min(ctx.canvas.width, ctx.canvas.height) * 0.0028 ? 0 : spikes;
    for (let i = 0; i < nSp; i++) {
      const a = angle + (i * Math.PI * 2) / spikes;
      const len = size * (i % 2 ? 10 : 14);
      const lg = ctx.createLinearGradient(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len);
      lg.addColorStop(0, C.rgba(C.lerp(rgb, [255, 255, 255], 0.6), 0.85));
      lg.addColorStop(1, C.rgba(rgb, 0));
      ctx.strokeStyle = lg;
      ctx.lineWidth = Math.max(0.6, size * 0.22);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
    }
    ctx.restore();
  };
  function scatterBrightStars(ctx, t, count, scale = 1) {
    const { w, h, u, rng } = t;
    const tints = [[170, 200, 255], [255, 240, 220], [255, 205, 160], [200, 220, 255]];
    const ang = rng.pick([0, Math.PI / 4, Math.PI / 12]);
    for (let i = 0; i < count; i++) {
      const s = u * 0.0026 * scale * Math.pow(rng.random(), 2.2) + u * 0.0009;
      A.draw.brightStar(ctx, rng.random() * w, rng.random() * h, s, rng.pick(tints), rng.chance(0.25) ? 6 : 4, ang);
    }
  }
  A.scatterBrightStars = scatterBrightStars;

  /* ============================ NEBULA ============================ */
  const NEBULA_PALETTES = {
    'Pillars': ['#2fa3a8', '#d98a3b', '#fff1c1', '#3b1a10'],
    'Rose': ['#d6336c', '#5b2a86', '#ffd6e8', '#1c0d1f'],
    'Orion': ['#ff5d8f', '#2f6fd6', '#ffe9f2', '#14081e'],
    'Emerald': ['#20c997', '#1b4d89', '#e6fff7', '#071a1a'],
    'Inferno': ['#ff6b1a', '#a3122a', '#fff0b3', '#1f0505'],
    'Ice': ['#5fb4ff', '#9a7bff', '#f0f8ff', '#05081a'],
    'Gold': ['#f2b84b', '#7a3e9d', '#fff6d6', '#1a0f05'],
    'Cosmic Teal': ['#00c2c7', '#e34a6f', '#ecfffe', '#03141c'],
  };
  const nebOpts = [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(NEBULA_PALETTES).map((k) => ({ value: k, label: k })));

  const NEBULA_FS = `
uniform vec3 uC1, uC2, uC3, uC4;
uniform float uDensity, uGlow, uStars, uDust, uScale;
uniform vec2 uCore1, uCore2;
uniform float uAngle;
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float ca = cos(uAngle), sa = sin(uAngle);
  vec2 p = mat2(ca, sa, -sa, ca) * uv * uScale + uSeed.xy * 40.;
  vec2 q = vec2(fbm(p + vec2(0.035, 0.02) * uTime, 5), fbm(p + vec2(5.2, 1.3) - vec2(0.02, 0.03) * uTime, 5));
  vec2 r = vec2(fbm(p + 2.2 * q + vec2(1.7, 9.2), 6), fbm(p + 2.2 * q + vec2(8.3, 2.8), 6));
  float fv = fbm(p + 2.4 * r, 7);
  float thr = -0.28 + (1. - uDensity) * 0.4;
  // two emission channels, like narrow-band telescope filters
  float g1 = smoothstep(thr, thr + 0.6, fv + 0.3 * length(q) - 0.1);
  float g2 = smoothstep(thr + 0.05, thr + 0.7, fbm(p * 0.8 + 1.8 * r.yx + 11.3, 6) + 0.25 * q.x);
  g1 = pow(g1, 1.6); g2 = pow(g2, 1.8);
  float gas = max(g1, g2);
  // wispy filaments
  float fil = 1. - abs(fbm(p * 2.2 + 2. * r + 7.7, 6)) * 2.6;
  fil = pow(clamp(fil, 0., 1.), 10.);
  float l1 = exp(-dot(uv - uCore1, uv - uCore1) * 2.2);
  float l2 = exp(-dot(uv - uCore2, uv - uCore2) * 4.);
  float light = 0.3 + 1.8 * l1 + 0.9 * l2;
  vec3 em = (uC1 * g1 * 1.25 + uC2 * g2 * 1.05) * light * uGlow;
  em += mix(uC1, uC3, 0.5) * fil * gas * light * 0.7 * uGlow;
  float core = exp(-dot(uv - uCore1, uv - uCore1) * 30.);
  em += uC3 * core * (0.12 + gas) * 1.2 * uGlow;
  em += mix(uC2, uC1, 0.5) * 0.045 * (0.6 + fbm(uv * 1.3 + 3.1, 4)) * uGlow;
  // dust lanes with soft edges
  float dd = fbm(p * 1.2 + r * 1.4 + 31.7, 6);
  float dust = smoothstep(0.04, 0.32, dd) * uDust;
  float dustEdge = smoothstep(0.0, 0.1, dd) - smoothstep(0.1, 0.24, dd);
  em *= 1. - 0.9 * dust;
  em += uC4 * 0.3 * dustEdge * light * uDust * gas;
  vec3 bg = vec3(0.004, 0.005, 0.012) + uC4 * 0.04;
  vec3 stars = starField(uv * 1.2 + uSeed.zw * 9., uStars, 1.1, uSeed.z) * (1. - 0.92 * dust) * (1. - 0.55 * clamp(gas * light, 0., 1.));
  vec3 col = bg + em + stars;
  col = 1. - exp(-col * 1.55);
  col = sat(col, 1.12);
  col = pow(col, vec3(0.95));
  fragColor = vec4(col + dither(fc), 1.);
}`;
  A.register({
    animated: true,
    id: 'nebula', name: 'Nebula', category: 'Space', blurb: 'Glowing clouds of cosmic gas and dust',
    params: [
      P.select('colors', 'Colors', nebOpts, 'auto'),
      P.range('density', 'Gas', 0.3, 1, 0.65),
      P.range('glow', 'Glow', 0.3, 2, 1.1),
      P.range('dust', 'Dust lanes', 0, 1, 0.55),
      P.range('stars', 'Stars', 0, 2, 1),
      P.range('zoom', 'Zoom', 0.5, 3, 1.4),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const key = rng.or(p.colors, rng.pick(Object.keys(NEBULA_PALETTES)), p.colors);
      const pal = NEBULA_PALETTES[key].map(f);
      const ar = t.aspect;
      const core1 = [rng.range(-0.35, 0.35) * ar, rng.range(-0.25, 0.25)];
      const core2 = [rng.range(-0.5, 0.5) * ar, rng.range(-0.4, 0.4)];
      await t.shade(NEBULA_FS, {
        uC1: pal[0], uC2: pal[1], uC3: pal[2], uC4: pal[3], uDensity: p.density, uGlow: p.glow, uStars: p.stars,
        uDust: p.dust, uScale: p.zoom, uCore1: core1, uCore2: core2, uAngle: rng.range(0, 6.28),
      });
      scatterBrightStars(ctx, t, Math.round(rng.int(3, 9) * p.stars), 1);
    },
  });

  /* ============================ GALAXY ============================ */
  const GALAXY_FS = `
uniform float uArms, uPitch, uTilt, uRot, uSize, uDustAmt, uStars, uBulge, uKnots;
uniform vec2 uCenter;
uniform vec3 uArmCol, uCoreCol, uKnotCol, uDustCol;
vec3 galaxyAt(vec2 uv, vec2 center, float size, float rot, float tilt, float arms, float pitch, float bulgeAmt, float dustAmt, float knotsAmt, out float dens){
  vec2 d = (uv - center) / size;
  float c = cos(rot), s = sin(rot);
  d = mat2(c, s, -s, c) * d;           // the disk's orientation on screen
  d.y /= max(cos(tilt), 0.12);         // seen at an angle
  float rr0 = length(d);
  float spin = uTime * 0.12 / (0.25 + rr0); // live mode: inner parts turn faster
  d = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * d;
  float r = length(d);
  float th = atan(d.y, d.x);
  float warp = 0.6 * fbm(d * 3. + uSeed.xy * 10., 4);
  float k = arms / tan(pitch);
  float ph = arms * th - log(r + 0.02) * k + warp * 3.;
  float arm = pow(0.5 + 0.5 * cos(ph), 2.5);
  float armSharp = pow(0.5 + 0.5 * cos(ph), 7.);
  float disk = exp(-r / 0.3) * smoothstep(0.95, 0.45, r);
  float bulge = exp(-pow(r / (0.07 + 0.05 * bulgeAmt), 0.9)) ;
  float clump = fbm(d * 9. + uSeed.zw * 20., 5);
  float knots = smoothstep(0.18, 0.42, clump) * armSharp * smoothstep(0.08, 0.25, r) * knotsAmt;
  float dustLane = pow(0.5 + 0.5 * cos(ph + 0.75), 9.) * smoothstep(0.06, 0.22, r) * (0.55 + 0.9 * fbm(d * 14. + 4.1, 4));
  vec3 col = uCoreCol * bulge * (1.4 + bulgeAmt * 1.5);
  col += uArmCol * disk * (0.32 + 1.2 * arm) * (0.7 + 0.7 * clump);
  col += uKnotCol * knots * disk * 3.5;
  col += vec3(1.) * armSharp * disk * 0.25;
  col *= 1. - clamp(dustAmt * dustLane * 1.2, 0., 0.92) * smoothstep(0.0, 0.12, disk);
  col += uDustCol * dustLane * disk * 0.08 * dustAmt;
  // fine stellar grain inside the disk
  float g = hash12(floor(uv * uRes.y * 0.5));
  col += disk * pow(g, 40.) * 1.5 * (0.5 + arm);
  dens = clamp(disk * 2. + bulge, 0., 1.);
  return col;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float dens;
  vec3 col = galaxyAt(uv, uCenter, uSize, uRot, uTilt, uArms, uPitch, uBulge, uDustAmt, uKnots, dens);
  // distant galaxies
  vec2 g = uv * 7.;
  vec2 id = floor(g);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 cid = id + vec2(x, y);
    vec3 h = hash32(cid + 41.7 + uSeed.x * 13.);
    if (h.z > 0.22) continue;
    vec2 pos = (cid + 0.2 + 0.6 * h.xy) / 7.;
    vec2 dd = uv - pos;
    float a = h.x * 6.28; float ca = cos(a), sa = sin(a);
    dd = mat2(ca, sa, -sa, ca) * dd;
    dd.y /= 0.25 + 0.75 * h.y;
    float rr = length(dd) / (0.004 + 0.01 * h.z);
    vec3 gc = mix(vec3(1., 0.85, 0.65), vec3(0.7, 0.8, 1.), h.y);
    col += gc * exp(-rr * rr) * 0.35 * (1. - dens);
  }
  col += starField(uv + uSeed.zw * 5., uStars, 1., uSeed.w) * (1. - 0.6 * dens);
  col += vec3(0.008, 0.009, 0.02);
  col = 1. - exp(-col * 1.35);
  col = sat(col, 1.1);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const GALAXY_LOOKS = {
    'Classic': { arm: '#9fc3ff', core: '#ffd9a0', knot: '#ff6fa8', dust: '#5a3520' },
    'Golden': { arm: '#ffd48a', core: '#fff0c8', knot: '#ff8a5c', dust: '#4a2b10' },
    'Sapphire': { arm: '#6fa8ff', core: '#e8f0ff', knot: '#b58aff', dust: '#1a2040' },
    'Rose': { arm: '#ff9ad5', core: '#ffe3c2', knot: '#ff4f81', dust: '#40152a' },
    'Teal': { arm: '#6ff0e0', core: '#fff1d6', knot: '#ff7a59', dust: '#0f3030' },
  };
  A.register({
    animated: true,
    id: 'galaxy', name: 'Spiral Galaxy', category: 'Space', blurb: 'A swirling island of a billion suns',
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(GALAXY_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('arms', 'Arms', 2, 5, 2, 1),
      P.range('tilt', 'Tilt', 0, 1.35, 1.0),
      P.range('size', 'Size', 0.3, 1.4, 0.72),
      P.range('wind', 'Winding', 0.15, 0.6, 0.32),
      P.range('dust', 'Dust', 0, 1, 0.6),
      P.range('stars', 'Stars', 0, 2, 1),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = GALAXY_LOOKS[rng.or(p.look, rng.pick(Object.keys(GALAXY_LOOKS)), p.look)];
      await t.shade(GALAXY_FS, {
        uArms: p.arms, uPitch: p.wind, uTilt: p.tilt, uRot: rng.range(0, 6.28), uSize: p.size, uDustAmt: p.dust,
        uStars: p.stars, uBulge: rng.range(0.2, 1), uKnots: rng.range(0.5, 1.2),
        uCenter: [rng.range(-0.1, 0.1) * t.aspect, rng.range(-0.05, 0.05)],
        uArmCol: f(lk.arm), uCoreCol: f(lk.core), uKnotCol: f(lk.knot), uDustCol: f(lk.dust),
      });
      scatterBrightStars(ctx, t, Math.round(rng.int(2, 6) * p.stars), 0.9);
    },
  });

  /* ============================ PLANET ============================ */
  const PLANET_FS = `
uniform vec2 uPC; uniform float uPR;
uniform vec3 uL;
uniform float uType;
uniform vec3 uA, uB, uC, uD;
uniform vec3 uAtm; uniform float uAtmAmt;
uniform float uRings; uniform vec3 uRingN; uniform float uR1, uR2; uniform vec3 uRingCol;
uniform vec3 uMoon; uniform vec3 uMoonCol;
uniform float uStars; uniform vec3 uNebA, uNebB; uniform float uNeb;
uniform mat3 uSpin;
uniform float uSea, uClouds, uCity;
uniform vec2 uSpot;

float ringDensity(float rr){
  float x = (rr - uR1) / (uR2 - uR1);
  if (x < 0. || x > 1.) return 0.;
  float bands = 0.5 + 0.9 * fbm(vec2(rr * 14., uSeed.x * 9.), 6);
  bands *= 0.75 + 0.25 * sin(rr * 240. + gnoise(vec2(rr * 30., 1.7)) * 4.);
  bands = clamp(bands, 0.05, 1.);
  float gap = smoothstep(0.015, 0.03, abs(x - 0.62));
  float gap2 = smoothstep(0.006, 0.014, abs(x - 0.82));
  float edge = smoothstep(0., 0.06, x) * smoothstep(1., 0.9, x);
  return clamp(bands * gap * gap2 * edge * (0.65 + 0.35 * x), 0., 1.);
}

vec3 surface(vec3 n, out float spec, out float emiss, out float night){
  spec = 0.; emiss = 0.; night = 0.;
  vec3 s = n + uSeed.xyz * 7.;
  if (uType < 0.5) { // gas giant
    float lat = n.y;
    float turb = fbm3(n * vec3(3., 9., 3.) + uSeed.xyz * 5., 6);
    float eddy = fbm3(n * vec3(5., 26., 5.) + uSeed.zyx * 3., 5);
    float b = lat * 7.5 + turb * 0.9 + eddy * 0.35;
    float t1 = 0.5 + 0.5 * sin(b * 2.3);
    float t2 = 0.5 + 0.5 * sin(b * 5.9 + 1.7);
    float t3 = fbm(vec2(b * 6., 3.7), 3);
    vec3 col = mix(uA, uB, smoothstep(0.1, 0.9, t1 * 0.65 + t2 * 0.35));
    col = mix(col, uC, smoothstep(0.65, 0.98, t2) * 0.45);
    col *= 0.88 + 0.24 * t3;
    col = mix(col, uD, smoothstep(0.2, 0.5, fbm3(n * vec3(6., 22., 6.) + 3.3, 5)) * 0.35);
    // great storm
    vec2 sp = vec2(atan(n.x, n.z), n.y);
    vec2 dd = (sp - uSpot) / vec2(0.36, 0.13);
    float st = length(dd);
    float swirl = fbm(vec2(atan(dd.y, dd.x) * 1.5, st * 3.) + 7., 4);
    col = mix(col, mix(uD, uC, 0.4 + swirl), smoothstep(1., 0.6, st) * 0.85);
    return col;
  }
  if (uType < 1.5) { // terran
    float h = fbm3(s * 1.6, 8) + 0.12 * fbm3(s * 9., 4);
    float sea = uSea;
    vec3 col;
    float lat = abs(n.y);
    if (h < sea) {
      float dpt = clamp((sea - h) * 4., 0., 1.);
      col = mix(uB * 1.5, uA, pow(dpt, 0.5));
      spec = 1.;
    } else {
      float hh = (h - sea) / 0.35;
      vec3 green = uC, sand = uD;
      float dry = smoothstep(-0.1, 0.25, fbm3(s * 2.3 + 9., 4) + (0.4 - lat) * 0.4);
      col = mix(green, sand, dry);
      col = mix(col, vec3(0.42, 0.36, 0.3), smoothstep(0.35, 0.8, hh));
      night = smoothstep(0.1, 0.5, fbm3(s * 18., 3) + 0.25) * (1. - dry * 0.7);
    }
    float ice = smoothstep(0.72, 0.8, lat + 0.08 * fbm3(s * 4., 4));
    col = mix(col, vec3(0.93, 0.96, 1.), ice);
    float cl = fbm3(s * 2.2 + vec3(fbm3(s * 4., 3)) * 1.5, 6);
    float clouds = smoothstep(0.0, 0.32, cl + 0.1 - (1. - uClouds) * 0.35) * uClouds;
    col = mix(col, vec3(1.), clouds * 0.92);
    spec *= 1. - clouds;
    night *= 1. - clouds;
    return col;
  }
  if (uType < 2.5) { // ice world
    float r = ridged(vec2(atan(n.x, n.z) * 2., n.y * 3.) + uSeed.xy * 9., 6);
    float h = fbm3(s * 2., 6);
    vec3 col = mix(uA, uB, smoothstep(-0.3, 0.3, h));
    col = mix(col, uC, smoothstep(0.75, 0.95, r) * 0.7);
    spec = 0.35;
    return col;
  }
  if (uType < 3.5) { // lava
    float h = fbm3(s * 2.5, 7);
    float cracks = 1. - abs(fbm3(s * 4.5 + h * 2., 6)) * 5.;
    cracks = pow(clamp(cracks, 0., 1.), 4.);
    vec3 col = mix(uA, uB, smoothstep(-0.3, 0.4, h));
    emiss = cracks * (0.6 + 0.4 * smoothstep(-0.2, 0.3, h));
    return col;
  }
  // desert / rocky
  float h = fbm3(s * 2., 7);
  float r = ridged(vec2(atan(n.x, n.z) * 3., n.y * 4.) + uSeed.zw * 9., 5);
  vec3 col = mix(uA, uB, smoothstep(-0.35, 0.35, h));
  col = mix(col, uC, smoothstep(0.6, 0.9, r) * 0.4);
  float ice = smoothstep(0.86, 0.9, abs(n.y) + 0.05 * fbm3(s * 5., 3));
  col = mix(col, vec3(0.95), ice);
  return col;
}

void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  // background
  vec3 col = vec3(0.004, 0.005, 0.01);
  float neb = fbm(uv * 1.6 + uSeed.zw * 30., 6);
  float neb2 = fbm(uv * 3.1 + vec2(neb) * 1.5 + 5.5, 6);
  col += mix(uNebA, uNebB, smoothstep(-0.3, 0.3, neb2)) * smoothstep(-0.1, 0.5, neb) * 0.22 * uNeb;
  col += starField(uv + uSeed.xy * 3., uStars, 1., uSeed.y);
  // sun glow from light direction
  vec2 sunPos = uPC + normalize(uL.xy + 1e-4) * 1.6;
  float sd = length(uv - sunPos);
  col += vec3(1., 0.9, 0.75) * (0.03 / (sd + 0.05)) * 0.35 * smoothstep(0.1, 0.9, uL.z * -1. + 0.6);

  // moon
  if (uMoon.z > 0.) {
    vec2 m = (uv - uMoon.xy) / uMoon.z;
    float mr = dot(m, m);
    if (mr < 1.) {
      vec3 mn = vec3(m, sqrt(1. - mr));
      float tex = fbm3(mn * 3. + 5.1, 6);
      float crater = smoothstep(0.1, 0.2, abs(fbm3(mn * 6. + 1.3, 3)));
      vec3 mc = uMoonCol * (0.7 + 0.5 * tex) * (0.8 + 0.2 * crater);
      float dif = clamp(dot(mn, uL) * 1.1 + 0.03, 0., 1.);
      float aa = smoothstep(1., 1. - 3. * pxSize() / uMoon.z, sqrt(mr));
      col = mix(col, mc * dif, aa);
    }
  }

  vec2 q = (uv - uPC) / uPR;
  float r2 = dot(q, q);
  float pz = r2 < 1. ? sqrt(1. - r2) : -1e3;
  float aaw = 2.5 * pxSize() / uPR;

  // ring geometry (orthographic view)
  float ringA = 0.; vec3 ringC = vec3(0.); float ringZ = -1e3;
  if (uRings > 0.5) {
    float z = -(uRingN.x * q.x + uRingN.y * q.y) / uRingN.z;
    vec3 P = vec3(q, z);
    float rr = length(P);
    float dens = ringDensity(rr);
    if (dens > 0.) {
      // shadow of the planet on the ring
      float b = dot(P, uL), c = dot(P, P) - 1.;
      float sh = (b < 0. && b * b - c > 0.) ? 0.12 : 1.;
      float lit = 0.35 + 0.65 * abs(dot(uRingN, uL));
      vec3 rc = uRingCol * (0.75 + 0.5 * gnoise(vec2(rr * 40., 1.)));
      ringC = rc * lit * sh;
      ringA = dens * 0.92;
      ringZ = z;
    }
  }

  // ring behind the planet
  if (ringA > 0. && ringZ < pz) col = mix(col, ringC, ringA);

  // atmosphere halo outside the disk
  float rr = sqrt(r2);
  if (rr >= 1. - aaw) {
    vec2 dir = q / max(rr, 1e-4);
    float lf = clamp(dot(dir, normalize(uL.xy + 1e-4)) * 0.6 + 0.45 + uL.z * 0.3, 0., 1.);
    float halo = exp(-(rr - 1.) * 22. / (0.4 + uAtmAmt)) * uAtmAmt;
    col += uAtm * halo * lf * 1.2;
  }

  // planet body
  if (r2 < 1.) {
    vec3 n = vec3(q, pz);
    vec3 ns = uSpin * n;
    float spec, emiss, night;
    vec3 base = surface(ns, spec, emiss, night);
    float ndl = dot(n, uL);
    float dif = clamp(ndl * 1.05 + 0.02, 0., 1.);
    float term = smoothstep(-0.12, 0.25, ndl);
    // ring shadow on the planet
    if (uRings > 0.5) {
      float tt = -dot(uRingN, n) / dot(uRingN, uL);
      if (tt > 0.) {
        vec3 Q = n + tt * uL;
        float d = ringDensity(length(Q));
        dif *= 1. - d * 0.75;
      }
    }
    vec3 lit = base * dif;
    vec3 h = normalize(uL + vec3(0., 0., 1.));
    lit += vec3(1., 0.95, 0.85) * pow(max(dot(n, h), 0.), 60.) * spec * 0.7 * term;
    lit += vec3(1., 0.75, 0.4) * night * (1. - term) * 0.55 * uCity;
    lit += vec3(1., 0.35, 0.05) * emiss * (1.2 - 0.6 * term) * 1.4;
    float rim = pow(1. - pz, 2.2);
    lit += uAtm * rim * uAtmAmt * clamp(ndl + 0.35, 0., 1.) * 1.1;
    lit = mix(lit, lit + uAtm * 0.15 * uAtmAmt, rim);
    float edge = smoothstep(1., 1. - aaw, rr);
    col = mix(col, lit, edge);
  }

  // ring in front
  if (ringA > 0. && ringZ >= pz) col = mix(col, ringC, ringA);

  col = 1. - exp(-col * 1.5);
  col = sat(col, 1.08);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const PLANET_TYPES = [
    { value: 'auto', label: 'Surprise me' },
    { value: 'gas', label: 'Gas giant' },
    { value: 'terran', label: 'Living world' },
    { value: 'ice', label: 'Ice world' },
    { value: 'lava', label: 'Lava world' },
    { value: 'desert', label: 'Desert world' },
  ];
  const PLANET_LOOKS = {
    gas: [['#c9a27e', '#f1e0c5', '#8c5a3c', '#d4703c', '#ffc59a'], ['#7fa7c9', '#d9e8f2', '#3f6a8c', '#2a4d7a', '#a6e1ff'], ['#d9b5e3', '#f5e6fa', '#8f5aa8', '#c14f8b', '#ffb3e6'], ['#a8c99a', '#eef5e0', '#4f7a4a', '#c9a44a', '#d7ffb3']],
    terran: [['#0b2a5a', '#2a7fbf', '#3f7a3a', '#c2a46e', '#8ec9ff'], ['#0a3a4a', '#2fb3b3', '#5b8a3a', '#d9b98a', '#9fe6ff']],
    ice: [['#b9d7ea', '#f2f8ff', '#6fa6d1', '#ffffff', '#bfe3ff']],
    lava: [['#1a1010', '#3a2420', '#000000', '#000000', '#ff8a4a']],
    desert: [['#b5532c', '#e0985a', '#6e2f1a', '#000000', '#ffb38a'], ['#9e8a6e', '#d9c7a6', '#5c4a38', '#000000', '#e6d2b8']],
  };
  A.register({
    id: 'planet', name: 'Planet Vista', category: 'Space', blurb: 'A world with rings, moons and a glowing sky',
    params: [
      P.select('type', 'World', PLANET_TYPES, 'auto'),
      P.range('size', 'Size', 0.3, 1.6, 0.75),
      P.select('rings', 'Rings', [{ value: 'auto', label: 'Maybe' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }], 'auto'),
      P.range('light', 'Light angle', 0, 6.28, 2.3),
      P.range('atmo', 'Atmosphere', 0, 1.5, 0.8),
      P.range('stars', 'Stars', 0, 2, 1),
      P.toggle('moon', 'Moon', true),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const type = rng.or(p.type, rng.weighted([['gas', 3], ['terran', 3], ['ice', 1], ['lava', 1], ['desert', 1.5]]), p.type);
      const look = rng.pick(PLANET_LOOKS[type]).map(f);
      const typeIdx = { gas: 0, terran: 1, ice: 2, lava: 3, desert: 4 }[type];
      const R = p.size * 0.5;
      const ar = t.aspect;
      // composition: planet off-center, partially out of frame for large sizes
      const side = rng.sign();
      let pc = [side * rng.range(0.05, 0.32) * ar, rng.range(-0.35, 0.15) - (R > 0.5 ? (R - 0.5) * 0.8 : 0)];
      if (t.planetAt) pc = t.planetAt(R, side);   // another style can place the planet
      const la = p.light, le = rng.range(0.1, 0.55);
      const L = [Math.cos(la) * Math.cos(le), Math.sin(la) * Math.cos(le), Math.sin(le)];
      const ringsOn = p.rings === 'yes' || (p.rings === 'auto' && (type === 'gas' ? rng.chance(0.75) : rng.chance(0.25)));
      // ring normal: mostly facing up-ish, slightly toward viewer
      const tiltX = rng.range(0.12, 0.4) * rng.sign(), roll = rng.range(-0.45, 0.45);
      let N = [Math.sin(roll) * Math.cos(tiltX), Math.cos(roll) * Math.cos(tiltX), Math.sin(Math.abs(tiltX)) + 0.08];
      const nl = Math.hypot(...N); N = N.map((v) => v / nl);
      // spin matrix (rotate texture)
      const ax = rng.range(-0.5, 0.5), ay = rng.range(0, 6.28);
      const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
      const spin = [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
      const atmCols = { gas: look[4], terran: [0.35, 0.6, 1], ice: [0.6, 0.85, 1], lava: [1, 0.45, 0.2], desert: look[4] };
      const moonOn = p.moon;
      const mr = R * rng.range(0.08, 0.16);
      const ma = rng.range(0, 6.28);
      const md = R * rng.range(1.7, 2.6) + mr;
      let moon = [pc[0] + Math.cos(ma) * md, pc[1] + Math.sin(ma) * md, moonOn ? mr : 0];
      if (Math.abs(moon[0]) > 0.48 * ar || Math.abs(moon[1]) > 0.45) moon = [pc[0] - side * (R + mr * 3), pc[1] + R * 0.9, moonOn ? mr : 0];
      const nebPairs = [['#2a4d9c', '#8a2f7a'], ['#1d6b73', '#3a2f8a'], ['#7a2f3a', '#2a3f7a'], ['#2f6a4a', '#1a2f6a']].map((x) => x.map(f));
      const neb = rng.pick(nebPairs);
      await t.shade(PLANET_FS, {
        uPC: pc, uPR: R, uL: L, uType: typeIdx, uA: look[0], uB: look[1], uC: look[2], uD: look[3],
        uAtm: atmCols[type], uAtmAmt: p.atmo, uRings: ringsOn ? 1 : 0, uRingN: N, uR1: rng.range(1.25, 1.45), uR2: rng.range(1.9, 2.5),
        uRingCol: f(rng.pick(['#d9c3a0', '#c9b8a6', '#e6d7c3', '#b8c7d9', '#d6b8a0'])),
        uMoon: moon, uMoonCol: f(rng.pick(['#bfb8ad', '#a89f94', '#c9c2d6', '#d1b89e'])),
        uStars: p.stars, uNebA: neb[0], uNebB: neb[1], uNeb: rng.range(0.4, 1.2),
        uSpin: spin, uSea: rng.range(-0.08, 0.08), uClouds: rng.range(0.4, 1), uCity: rng.chance(0.6) ? 1 : 0,
        uSpot: [rng.range(-2, 2), rng.range(-0.45, 0.45)],
      }, { tile: 768 });
      scatterBrightStars(ctx, t, Math.round(rng.int(1, 4) * p.stars), 0.8);
    },
  });

  /* ============================ BLACK HOLE ============================ */
  const BH_FS = `
uniform float uIncl, uRoll, uInner, uOuter, uStars, uZoom, uDiskBright;
uniform vec3 uHot, uCool;
vec3 skyDir(vec3 d, float pxAng){
  vec3 col = vec3(0.003, 0.004, 0.008);
  for (int L = 0; L < 3; L++){
    float S = 150. + float(L) * 140.;
    vec3 c = floor(d * S);
    vec3 h = hash33(c + float(L) * 31.7 + uSeed.x * 7.);
    if (h.z > 0.07 + 0.05 * float(2 - L)) continue;
    vec3 sp = normalize((c + 0.3 + 0.4 * h) / S);
    float ang = length(d - sp);
    float mag = pow(h.x, 10.);
    float r0 = 0.00035 + 0.0012 * mag;
    float sg = max(r0, pxAng * 0.75);
    col += mix(vec3(0.7, 0.8, 1.), vec3(1., 0.85, 0.7), h.y) * exp(-ang * ang / (sg * sg)) * (r0 * r0) / (sg * sg) * (0.6 + 7. * mag) * uStars;
  }
  float n = fbm3(d * 2.5 + uSeed.yzw * 9., 5);
  col += mix(vec3(0.15, 0.08, 0.3), vec3(0.05, 0.12, 0.3), smoothstep(-0.3, 0.3, fbm3(d * 4. + 3., 4))) * smoothstep(-0.05, 0.45, n) * 0.22;
  return col;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float cr = cos(uRoll), sr = sin(uRoll);
  uv = mat2(cr, sr, -sr, cr) * uv;
  float D = 26.;
  vec3 ro = vec3(0., sin(uIncl) * D, -cos(uIncl) * D);
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0., 1., 0.), fw));
  vec3 up = cross(fw, rt);
  vec3 rd = normalize(fw * uZoom + uv.x * rt + uv.y * up);
  vec3 p = ro, v = rd;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);
  vec3 col = vec3(0.);
  float trans = 1.;
  bool captured = false;
  for (int i = 0; i < 400; i++){
    float r2 = dot(p, p);
    float r = sqrt(r2);
    if (r < 1.) { captured = true; break; }
    float dt = clamp(0.06 * r, 0.015, 1.2);
    vec3 acc = -1.5 * h2 * p / (r2 * r2 * r);
    v += acc * dt;
    vec3 pn = p + v * dt;
    if (p.y * pn.y < 0.) {
      float tt = p.y / (p.y - pn.y);
      vec3 c = mix(p, pn, tt);
      float rr = length(c.xz);
      if (rr > uInner && rr < uOuter) {
        float ang = atan(c.z, c.x) - uTime * 1.6 * pow(uInner / rr, 1.5);
        float lr = log(rr);
        float swirl = fbm(vec2(lr * 7., ang * 2. + lr * 5.) + uSeed.xy * 9., 6);
        float streak = 0.5 + 0.5 * fbm(vec2(lr * 30., ang * 4. + lr * 12.) + 3.3, 4);
        float temp = pow(uInner / rr, 0.9);
        vec3 dc = mix(uCool, uHot, clamp(temp * 1.2, 0., 1.));
        float edge = smoothstep(uInner, uInner * 1.25, rr) * smoothstep(uOuter, uOuter * 0.55, rr);
        vec3 vel = normalize(vec3(-c.z, 0., c.x)) * sqrt(0.5 / rr);
        float dop = clamp(1. + 1.8 * dot(vel, -normalize(v)), 0.25, 2.4);
        float I = temp * temp * (0.55 + 0.9 * swirl + 0.35 * streak) * edge * dop * dop * dop * uDiskBright;
        vec3 shift = dop > 1. ? mix(dc, vec3(0.75, 0.85, 1.), clamp((dop - 1.) * 0.35, 0., 0.5)) : mix(dc, vec3(1., 0.35, 0.15), clamp((1. - dop) * 0.8, 0., 0.6));
        float a = clamp(edge * (0.55 + 0.6 * swirl), 0., 0.97);
        col += trans * shift * I * 2.2;
        trans *= 1. - a;
        if (trans < 0.02) break;
      }
    }
    p = pn;
    if (r > 45. && dot(p, v) > 0.) break;
  }
  if (!captured) col += trans * skyDir(normalize(v), 1. / (uRes.y * uZoom));
  // photon ring glow
  col = 1. - exp(-col * 1.3);
  col = sat(col, 1.1);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const BH_LOOKS = {
    'Inferno': ['#fff2d6', '#ff5a1f'],
    'Golden': ['#fffbe6', '#e08a1e'],
    'Plasma': ['#e6f3ff', '#7a3cff'],
    'Ice': ['#f2fbff', '#2a8cff'],
    'Crimson': ['#ffe6d6', '#c4122f'],
  };
  A.register({
    animated: true,
    id: 'blackhole', name: 'Black Hole', category: 'Space', blurb: 'Light bending around an event horizon',
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BH_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('incl', 'View angle', 0.02, 0.6, 0.12),
      P.range('zoom', 'Zoom', 1.2, 4, 2.1),
      P.range('disk', 'Disk size', 6, 18, 11),
      P.range('bright', 'Brightness', 0.3, 2, 1),
      P.range('stars', 'Stars', 0, 2, 1),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = BH_LOOKS[rng.or(p.look, rng.pick(Object.keys(BH_LOOKS)), p.look)].map(f);
      await t.shade(BH_FS, {
        uIncl: p.incl, uRoll: rng.range(-0.25, 0.25), uInner: 3, uOuter: p.disk, uStars: p.stars, uZoom: p.zoom,
        uDiskBright: p.bright, uHot: lk[0], uCool: lk[1],
      }, { tile: 512 });
    },
  });

  /* ============================ MILKY WAY ============================ */
  const MW_FS = `
uniform float uAngle, uCurve, uWidth, uBright, uStars, uGlow, uHorizon;
uniform vec2 uCore;
uniform vec3 uSkyTop, uSkyLow, uGlowCol, uCoreCol, uEdgeCol;
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float y01 = fc.y / uRes.y;
  // sky gradient
  float hz = smoothstep(uHorizon - 0.05, uHorizon + 0.55, y01);
  vec3 col = mix(uSkyLow, uSkyTop, pow(hz, 0.7));
  col += uGlowCol * exp(-(y01 - uHorizon) * 7.) * 0.55 * uGlow;
  // band coordinates
  float ca = cos(uAngle), sa = sin(uAngle);
  vec2 b = mat2(ca, sa, -sa, ca) * (uv - uCore);
  b.y += uCurve * b.x * b.x;
  float w = uWidth;
  float prof = exp(-b.y * b.y / (w * w));
  float along = exp(-b.x * b.x / 0.35);
  vec2 bp = b * 3.2 + uSeed.xy * 20.;
  float cl = fbm(bp + 0.6 * vec2(fbm(bp * 1.7, 5), fbm(bp * 1.7 + 3., 5)), 7);
  float glow = prof * (0.35 + 0.65 * smoothstep(-0.35, 0.45, cl));
  float fine = fbm(b * 14. + uSeed.zw * 10., 5);
  glow *= 0.8 + 0.4 * fine;
  // dust rift through the middle
  float rift = exp(-pow((b.y + 0.12 * w * fbm(vec2(b.x * 3., 1.7), 4)) / (w * 0.32), 2.));
  float riftN = smoothstep(-0.15, 0.35, fbm(b * vec2(5., 12.) + 9.1, 6));
  float dark = clamp(rift * riftN * 1.1 + smoothstep(0.1, 0.4, fbm(b * 7. + 2.2, 5)) * prof * 0.45, 0., 0.95);
  vec3 bandCol = mix(uEdgeCol, uCoreCol, clamp(along * 1.3 + prof * 0.2, 0., 1.));
  vec3 mw = bandCol * glow * (0.25 + 1.25 * along) * uBright;
  // pink emission knots
  float knots = smoothstep(0.32, 0.55, fbm(b * 22. + 4.4, 4)) * prof * along;
  mw += vec3(1., 0.35, 0.45) * knots * 0.25 * uBright;
  mw *= 1. - dark;
  col += mw * smoothstep(uHorizon - 0.02, uHorizon + 0.2, y01);
  float dens = uStars * (0.6 + 4. * prof * (1. - dark * 0.7));
  vec3 st = starField(uv + uSeed.zw * 7., dens, 1., uSeed.x);
  col += st * smoothstep(uHorizon, uHorizon + 0.25, y01) * (1. - 0.4 * dark);
  // airglow
  col += vec3(0.08, 0.2, 0.1) * exp(-abs(y01 - uHorizon - 0.12) * 18.) * 0.15 * uGlow;
  col = 1. - exp(-col * 1.4);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const MW_SKIES = {
    'Deep night': { top: '#02040c', low: '#0d1830', glow: '#3a5a8c', core: '#ffe2b8', edge: '#a9c3ff' },
    'Twilight': { top: '#040817', low: '#1c2a5a', glow: '#ff8a5c', core: '#ffe9c9', edge: '#b8c8ff' },
    'Teal dusk': { top: '#020a10', low: '#0b3040', glow: '#2fb3a0', core: '#fff0d0', edge: '#9fd8ff' },
    'Violet': { top: '#05030f', low: '#24124a', glow: '#b05cff', core: '#ffd9f0', edge: '#c0a8ff' },
    'Desert glow': { top: '#03040b', low: '#1a1430', glow: '#ff9a3c', core: '#ffe6c2', edge: '#c9d2ff' },
  };
  function ridge(t, y0, amp, rough, seedLabel) {
    const { w, noise, rng } = t;
    const pts = [];
    const off = rng.range(0, 1000);
    const n = 200;
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * w;
      const xx = i / n * 3 * t.aspect / 1.7;
      let v = 0, a = 1, fq = 1, norm = 0;
      for (let o = 0; o < 6; o++) { v += a * (o === 0 ? noise.n2(xx * fq + off, 0.5) : Math.abs(noise.n2(xx * fq + off, o * 7.1)) * rough - rough * 0.5); norm += a; a *= 0.5; fq *= 2.1; }
      pts.push([x, y0 - (v / norm) * amp]);
    }
    return pts;
  }
  A.ridge = ridge;
  function drawPine(ctx, x, yBase, hgt, col, seedish) {
    // narrow conifer: jagged, drooping branch tiers that widen toward the base
    let r = Math.abs(Math.sin((x * 12.9898 + hgt * 78.233) * 0.01)) * 43758.5453;
    const rnd = () => { r = (r * 9301 + 49297) % 233280; return r / 233280; };
    const wdt = hgt * (0.2 + rnd() * 0.06);
    const tiers = 9 + Math.floor(rnd() * 5);
    const top = yBase - hgt;
    const left = [], right = [];
    for (let i = 0; i <= tiers; i++) {
      const k = i / tiers;
      const yy = top + hgt * 0.92 * k;
      const prof = Math.pow(k, 0.85) * wdt * (0.75 + rnd() * 0.5);
      const droop = hgt * 0.025;
      right.push([x + prof, yy + droop], [x + prof * 0.35, yy + droop * 0.2]);
      left.push([x - prof * (0.85 + rnd() * 0.3), yy + droop], [x - prof * 0.35, yy + droop * 0.2]);
    }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, top - hgt * 0.02);
    for (const p of right) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(x + hgt * 0.02, yBase); ctx.lineTo(x - hgt * 0.02, yBase);
    for (let i = left.length - 1; i >= 0; i--) ctx.lineTo(left[i][0], left[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  A.draw.pine = drawPine;
  function drawTree(ctx, t, x, y, size, col) { // bare tree silhouette with fine twigs
    const { rng } = t;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    function branch(x0, y0, len, ang, wdt, depth) {
      const bend = rng.range(-0.25, 0.25);
      const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
      const cx = x0 + Math.cos(ang + bend) * len * 0.5, cy = y0 + Math.sin(ang + bend) * len * 0.5;
      ctx.lineWidth = Math.max(0.6, wdt);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
      if (depth <= 0 || wdt < 0.5) return;
      const k = depth > 5 ? 2 : rng.int(2, 3);
      for (let i = 0; i < k; i++) {
        const spread = rng.range(0.25, 0.6) * (i % 2 ? 1 : -1);
        // branches lean upward and outward
        let na = ang + spread;
        na += (-Math.PI / 2 - na) * 0.12;
        branch(x1, y1, len * rng.range(0.62, 0.8), na, wdt * 0.62, depth - 1);
      }
    }
    // trunk with a slight flare at the base
    ctx.beginPath(); ctx.moveTo(x - size * 0.05, y + 2); ctx.quadraticCurveTo(x - size * 0.02, y - size * 0.1, x - size * 0.012, y - size * 0.22);
    ctx.lineTo(x + size * 0.012, y - size * 0.22); ctx.quadraticCurveTo(x + size * 0.02, y - size * 0.1, x + size * 0.05, y + 2); ctx.fill();
    const lean = rng.range(-0.12, 0.12);
    branch(x, y - size * 0.2, size * 0.2, -Math.PI / 2 + lean, size * 0.024, 8);
    branch(x, y - size * 0.15, size * 0.16, -Math.PI / 2 + lean - 0.5, size * 0.016, 7);
    branch(x, y - size * 0.17, size * 0.16, -Math.PI / 2 + lean + 0.5, size * 0.016, 7);
  }
  A.draw.tree = drawTree;

  A.register({
    id: 'milkyway', name: 'Milky Way', category: 'Space', blurb: 'The galaxy rising over a quiet horizon',
    params: [
      P.select('sky', 'Sky', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(MW_SKIES).map((k) => ({ value: k, label: k }))), 'auto'),
      P.select('ground', 'Foreground', [{ value: 'auto', label: 'Surprise me' }, { value: 'mountains', label: 'Mountains' }, { value: 'forest', label: 'Pine forest' }, { value: 'tree', label: 'Lone tree' }, { value: 'lake', label: 'Mountain lake' }, { value: 'none', label: 'Only sky' }], 'auto'),
      P.range('bright', 'Galaxy glow', 0.3, 2, 1),
      P.range('angle', 'Tilt', -1.2, 1.2, 0.55),
      P.range('stars', 'Stars', 0.2, 2.5, 1.2),
      P.range('glow', 'Horizon glow', 0, 1.5, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const sky = MW_SKIES[rng.or(p.sky, rng.pick(Object.keys(MW_SKIES)), p.sky)];
      const ground = rng.or(p.ground, rng.pick(['mountains', 'forest', 'tree', 'lake', 'mountains']), p.ground);
      const horizon = ground === 'none' ? 0.02 : rng.range(0.16, 0.3);
      await t.shade(MW_FS, {
        uAngle: p.angle + rng.range(-0.1, 0.1), uCurve: rng.range(-0.25, 0.25), uWidth: rng.range(0.09, 0.15), uBright: p.bright,
        uStars: p.stars, uGlow: p.glow, uHorizon: horizon, uCore: [rng.range(-0.2, 0.2) * t.aspect, rng.range(-0.05, 0.12)],
        uSkyTop: f(sky.top), uSkyLow: f(sky.low), uGlowCol: f(sky.glow), uCoreCol: f(sky.core), uEdgeCol: f(sky.edge),
      });
      scatterBrightStars(ctx, t, rng.int(2, 5), 0.6);
      if (ground === 'none') return;
      const yH = h * (1 - horizon);
      const dark = '#020306';
      const glowC = C.hex(sky.glow);
      // distant ridge, slightly lit by horizon glow
      const far = ridge(t, yH - u * 0.02, u * 0.09, 0.9);
      ctx.fillStyle = C.rgba(C.lerp([6, 8, 16], glowC, 0.12), 1);
      ctx.beginPath(); A.draw.smoothPath(ctx, far, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      if (ground === 'mountains' || ground === 'lake') {
        const near = ridge(t, yH + u * 0.04, u * 0.16, 1.2);
        ctx.fillStyle = dark;
        ctx.beginPath(); A.draw.smoothPath(ctx, near, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        if (ground === 'lake') {
          // reflective lake: mirror the sky above the waterline
          const wl = yH + u * 0.07;
          const lakeH = h - wl;
          if (lakeH > 4) {
            ctx.save();
            ctx.beginPath(); ctx.rect(0, wl, w, lakeH); ctx.clip();
            ctx.translate(0, wl * 2); ctx.scale(1, -1);
            ctx.globalAlpha = 0.55;
            ctx.drawImage(ctx.canvas, 0, wl - lakeH, w, lakeH, 0, wl - lakeH, w, lakeH);
            ctx.restore();
            ctx.fillStyle = 'rgba(2,4,10,0.35)'; ctx.fillRect(0, wl, w, lakeH);
            // ripples
            ctx.strokeStyle = 'rgba(160,190,255,0.08)'; ctx.lineWidth = Math.max(1, u * 0.0012);
            for (let i = 0; i < 90; i++) {
              const yy = wl + Math.pow(rng.random(), 1.6) * lakeH, xx = rng.random() * w, ll = u * rng.range(0.02, 0.12);
              ctx.beginPath(); ctx.moveTo(xx - ll / 2, yy); ctx.lineTo(xx + ll / 2, yy); ctx.stroke();
            }
            // shoreline trees
            for (let i = 0; i < 40; i++) {
              const xx = rng.random() * w, hh = u * rng.range(0.02, 0.06);
              drawPine(ctx, xx, wl + 1, hh, dark);
            }
          }
        }
      } else if (ground === 'forest') {
        const base = ridge(t, yH + u * 0.06, u * 0.05, 0.6);
        ctx.fillStyle = dark;
        ctx.beginPath(); A.draw.smoothPath(ctx, base, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        const count = Math.round(60 * t.aspect);
        for (let i = 0; i < count; i++) {
          const xx = rng.random() * w;
          const idx = Math.min(base.length - 1, Math.max(0, Math.round((xx / w) * (base.length - 1))));
          const hh = u * rng.range(0.05, 0.2) * (rng.chance(0.15) ? 1.4 : 1);
          drawPine(ctx, xx, base[idx][1] + u * 0.01, hh, dark);
        }
      } else if (ground === 'tree') {
        const base = ridge(t, yH + u * 0.05, u * 0.035, 0.4);
        ctx.fillStyle = dark;
        ctx.beginPath(); A.draw.smoothPath(ctx, base, false); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
        const tx = w * rng.range(0.15, 0.85);
        const idx = Math.round((tx / w) * (base.length - 1));
        drawTree(ctx, t, tx, base[idx][1] + u * 0.005, u * rng.range(0.35, 0.5), dark);
      }
    },
  });
})();

/* ============================ MOON & ECLIPSE ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const MOON_FS = `
uniform float uMode, uR, uStars, uClouds, uHalo;
uniform vec2 uC;
uniform vec3 uL, uCorona, uSkyTop, uSkyLow, uTint;
uniform mat3 uSpin;
// craters from a 3D cellular pattern on the sphere
float craters(vec3 p, float scale, vec3 L, out float rim){
  vec3 q = p * scale;
  vec3 i = floor(q), fr = fract(q);
  float shade = 0.; rim = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec3 g = vec3(x, y, z);
    vec3 h = hash33(i + g + uSeed.xyz * 13.);
    if (h.z > 0.55) continue;
    vec3 c = g + h - fr;
    float r = 0.18 + 0.32 * pow(h.x, 2.);
    float d = length(c) / r;
    if (d < 1.25) {
      vec3 dir = normalize(-c);
      // bowl: lit on the side away from the light, shadowed toward it
      float bowl = smoothstep(1., 0.2, d) * dot(dir, L);
      shade += bowl * 0.35;
      rim += smoothstep(0.75, 1., d) * smoothstep(1.25, 1., d);
    }
  }
  return shade;
}
vec3 moonSurface(vec3 n, vec3 L){
  vec3 s = uSpin * n;
  float maria = smoothstep(0.05, 0.25, fbm3(s * 1.6 + uSeed.yzw * 5., 5));
  float grain = fbm3(s * 14., 4);
  vec3 col = mix(vec3(0.78, 0.76, 0.72), vec3(0.38, 0.37, 0.36), maria);
  col *= 0.88 + 0.25 * grain;
  float rim1, rim2;
  float c1 = craters(s, 5., uSpin * L, rim1);
  float c2 = craters(s, 13., uSpin * L, rim2);
  col *= 1. + c1 + c2 * 0.6;
  col += vec3(0.08) * (rim1 + rim2 * 0.5);
  return col * uTint;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float y01 = fc.y / uRes.y;
  vec3 col = mix(uSkyLow, uSkyTop, smoothstep(0., 1., y01));
  vec2 d = uv - uC;
  float r = length(d) / uR;
  col += starField(uv + uSeed.zw * 4., uStars * 0.45, 0.7, uSeed.x) * (uMode < 1.5 ? 0.7 : 0.55) * smoothstep(0.6, 2.5, r);
  float ang = atan(d.y, d.x);
  float px = pxSize() / uR;
  if (uMode < 1.5) {
    // solar corona: radial streamers that fade with distance
    float str = fbm(vec2(ang * 3.2, 0.5) + uSeed.xy * 7., 5);
    float str2 = fbm(vec2(ang * 9., r * 0.6) + uSeed.zw * 7., 4);
    float streamers = pow(clamp(0.55 + str * 1.4 + str2 * 0.6, 0., 2.), 2.2);
    float corona = exp(-(r - 1.) * (2.4 - streamers * 0.75)) * step(1., r);
    float inner = exp(-(r - 1.) * 18.) * step(1., r);
    col += uCorona * (corona * 1.0 + inner * 1.6) * uHalo;
    // prominences: small pink flames at the limb
    float prom = smoothstep(0.62, 0.8, fbm(vec2(ang * 14., r * 8.) + 3.3, 4)) * smoothstep(1.06, 1.0, r) * step(1., r);
    col += vec3(1., 0.25, 0.4) * prom * 2.;
    // the moon's disk, faintly lit by earthshine
    if (r < 1.) {
      vec3 n = vec3(d / uR, sqrt(max(0., 1. - r * r)));
      vec3 m = moonSurface(n, vec3(0., 0., 1.)) * 0.012;
      col = mix(col, m, smoothstep(1., 1. - 2. * px, r));
    }
    if (uMode > 0.5) { // diamond ring
      vec2 dp = uC + uR * vec2(cos(uSeed.x * 6.28), sin(uSeed.x * 6.28)) * 1.0;
      float dd = length(uv - dp);
      vec2 q = uv - dp;
      float flare = 0.006 / (dd + 0.004) + 0.0007 / (abs(q.x) + 0.0006) * exp(-abs(q.y) * 30.) * 0.4 + 0.0007 / (abs(q.y) + 0.0006) * exp(-abs(q.x) * 30.) * 0.4;
      col += vec3(1., 0.97, 0.9) * flare * 1.4;
    }
  } else {
    // moonlight halo and thin clouds
    col += uTint * 0.25 * exp(-max(r - 1., 0.) * 2.5) * uHalo;
    col += uTint * 0.08 * exp(-max(r - 1., 0.) * 0.5) * uHalo;
    if (r < 1.) {
      float ri = min(r, 0.985);
      vec3 n = vec3(normalize(d) * ri, sqrt(max(0., 1. - ri * ri)));
      vec3 m = moonSurface(n, uL);
      float ndl = clamp(dot(n, uL), 0., 1.);
      float dif = clamp(1.6 * ndl / (ndl + n.z + 0.05), 0., 1.15) * smoothstep(0., 0.06, ndl); // Lommel-Seeliger: no dark limb
      vec3 lit = m * dif * 1.15 + m * 0.015; // earthshine
      col = mix(col, lit, smoothstep(1., 1. - 2. * px, r));
    }
    float cl = fbm(uv * vec2(1.5, 5.) + uSeed.xy * 9., 6);
    float clouds = smoothstep(0.05, 0.45, cl) * uClouds;
    vec3 cc = mix(uSkyLow * 1.4, uTint * 0.6, exp(-max(r - 1., 0.) * 1.5));
    col = mix(col, cc, clouds * 0.8);
  }
  col = 1. - exp(-col * 1.5);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  A.register({
    id: 'moon', name: 'Moon & Eclipse', category: 'Space', blurb: 'A cratered moon or a total eclipse',
    fx: { grain: 0.12, vignette: 0.25 },
    params: [
      P.select('mode', 'Scene', [{ value: 'auto', label: 'Surprise me' }, { value: 'full', label: 'Full moon' }, { value: 'crescent', label: 'Crescent' }, { value: 'eclipse', label: 'Eclipse' }, { value: 'ring', label: 'Diamond ring' }], 'auto'),
      P.range('size', 'Size', 0.1, 0.9, 0.45),
      P.range('halo', 'Glow', 0, 2, 1),
      P.range('clouds', 'Clouds', 0, 1, 0.3),
      P.range('stars', 'Stars', 0, 2, 0.8),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const mode = rng.or(p.mode, rng.weighted([['full', 2], ['crescent', 2], ['eclipse', 1.5], ['ring', 1]]), p.mode);
      const modeN = { eclipse: 0, ring: 1, full: 2, crescent: 3 }[mode];
      let L;
      if (mode === 'full') L = [rng.range(-0.25, 0.25), rng.range(-0.2, 0.2), 1];
      else { const a = rng.range(0, 6.28); L = [Math.cos(a), Math.sin(a) * 0.5, rng.range(-0.45, 0.35)]; }
      const ln = Math.hypot(...L); L = L.map((v) => v / ln);
      const ay = rng.range(0, 6.28), ax = rng.range(-0.4, 0.4);
      const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
      const spin = [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx];
      const night = rng.pick([['#02040c', '#0b1530'], ['#03030a', '#141030'], ['#020608', '#0b2230'], ['#050308', '#24121c']]);
      const tints = [[1, 0.97, 0.92], [1, 0.9, 0.78], [0.92, 0.96, 1], [1, 0.82, 0.62]];
      const R = p.size * 0.5;
      const cpos = [rng.range(-0.35, 0.35) * t.aspect * (1 - p.size * 0.6), rng.range(-0.15, 0.2)];
      await t.shade(MOON_FS, {
        uMode: modeN, uR: R, uStars: p.stars, uClouds: modeN >= 2 ? p.clouds : 0, uHalo: p.halo, uC: cpos, uL: L,
        uCorona: f(rng.pick(['#e8f0ff', '#fff4e0', '#e0ecff'])), uSkyTop: f(night[0]), uSkyLow: f(night[1]), uTint: rng.pick(tints), uSpin: spin,
      }, { tile: 768 });
    },
  });
})();
