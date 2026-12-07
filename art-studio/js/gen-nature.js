/* Aether — Nature generators */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));

  /* ======================= 3D TERRAIN (mountains & dunes) ======================= */
  const TERRAIN_FS = `
uniform float uMode;
uniform vec3 uSun, uSunCol, uSkyTop, uSkyHor, uFogCol;
uniform vec3 uRock, uRock2, uGrass, uSand;
uniform float uCloudSea;
uniform float uSnow, uWaterH, uClouds, uHaze, uCamH, uYaw, uPitch, uRough, uExposure, uGrassAmt, uFocal;
uniform vec2 uCamXZ;
uniform vec3 uWaterCol;

const mat2 M2 = mat2(0.8, -0.6, 0.6, 0.8);
float terrain(vec2 x, int oct){
  if (uMode < 0.5) {
    vec2 p = x / 900.;
    float a = 0., b = 1.;
    vec2 d = vec2(0.);
    for (int i = 0; i < 16; i++){
      if (i >= oct) break;
      vec3 n = noised(p);
      d += n.yz;
      a += b * n.x / (1. + dot(d, d));
      b *= 0.5;
      p = M2 * p * 2.;
    }
    return 380. * a * uRough;
  }
  vec2 p = x / 90.;
  float base = fbm(p * 0.05 + 1.3, 3);
  vec2 q = p + vec2(fbm(p * 0.12 + 3., 3), fbm(p * 0.12 + 7., 3)) * 3.;
  float d = dot(q, vec2(0.94, 0.34)) * 0.85;
  float fr = fract(d);
  // gentle windward slope and steep slip face, joined by a slightly rounded crest
  float wa = fr / 0.7, wb = (1. - fr) / 0.3, kk = 0.09;
  float hh = clamp(0.5 + 0.5 * (wb - wa) / kk, 0., 1.);
  float tri = mix(wb, wa, hh) - kk * hh * (1. - hh);
  tri = pow(max(tri, 0.), 1.25);
  float h = tri * 20. * (0.75 + 0.5 * fbm(p * 0.2 + 9., 2)) + base * 18.;
  if (oct > 6) h += sin(dot(p, vec2(38., 12.)) + gnoise(p * 3.) * 4.) * 0.07;
  return h;
}

float cloudTop(vec2 x){
  float b = fbm(x / 650. + 7.7, 4);
  float puff = sqrt(max(fbm(x / 170. + 3.1, 4) + 0.38, 0.));
  float small = sqrt(max(fbm(x / 55. + 9.4, 3) + 0.3, 0.));
  return uCloudSea + 70. * b + 34. * puff + 9. * small;
}
float sceneH(vec2 x, int oct){
  float h = terrain(x, oct);
  if (uCloudSea > -900.) h = max(h, cloudTop(x));
  return h;
}
float march(vec3 ro, vec3 rd, float tmax, int oct, int steps){
  float t = 1.;
  for (int i = 0; i < 400; i++){
    if (i >= steps) break;
    vec3 p = ro + rd * t;
    float h = p.y - sceneH(p.xz, oct);
    if (abs(h) < 0.0012 * t || t > tmax) break;
    t += (uMode < 0.5 ? 0.42 : 0.4) * h;
  }
  return t;
}
float softShadow(vec3 ro, vec3 rd){
  float res = 1., t = 2.;
  for (int i = 0; i < 48; i++){
    vec3 p = ro + rd * t;
    float h = p.y - terrain(p.xz, 6);
    res = min(res, 10. * h / t);
    if (res < 0.001 || p.y > 900.) break;
    t += clamp(h, 2., 80.);
  }
  return clamp(res, 0., 1.);
}
vec3 calcNormal(vec3 p, float t){
  float e = 0.0015 * t;
  int oct = uMode < 0.5 ? 14 : 8;
  return normalize(vec3(terrain(p.xz - vec2(e, 0.), oct) - terrain(p.xz + vec2(e, 0.), oct), 2. * e, terrain(p.xz - vec2(0., e), oct) - terrain(p.xz + vec2(0., e), oct)));
}

vec3 sky(vec3 rd){
  float y = max(rd.y, 0.);
  vec3 c = mix(uSkyHor, uSkyTop, pow(clamp(y / 0.4, 0., 1.), 0.7));
  float s = max(dot(rd, uSun), 0.);
  c += uSunCol * pow(s, 8.) * 0.18 + uSunCol * pow(s, 64.) * 0.5;
  c += uSunCol * smoothstep(0.99955, 0.9997, s) * 6.;
  // clouds on a high plane
  if (rd.y > 0.) {
    vec2 cuv = rd.xz / (rd.y + 0.06) * 1.6 + uSeed.xy * 30.;
    float cl = fbm(cuv * 0.9 + vec2(fbm(cuv * 0.6, 3)) * 0.8, 7);
    float cov = smoothstep(0.32 - uClouds * 0.5, 0.55 - uClouds * 0.3, cl + 0.25);
    float lightS = smoothstep(-0.2, 0.3, fbm(cuv * 0.9 + uSun.xz * 0.25, 5) - cl);
    vec3 ccol = mix(uSkyHor * 0.75 + uFogCol * 0.2, uSunCol * 1.15 + 0.15, 0.35 + 0.65 * lightS * (0.4 + 0.6 * pow(s, 3.)));
    ccol = mix(ccol, uSkyTop * 0.9, 0.15);
    c = mix(c, ccol, cov * smoothstep(0., 0.12, rd.y) * 0.95);
  }
  return c;
}

vec3 shadeCloud(vec3 pos, vec3 rd, float t){
  float e = 0.004 * t + 1.;
  vec3 n = normalize(vec3(cloudTop(pos.xz - vec2(e, 0.)) - cloudTop(pos.xz + vec2(e, 0.)), 1.2 * e, cloudTop(pos.xz - vec2(0., e)) - cloudTop(pos.xz + vec2(0., e))));
  float dif = clamp(dot(n, uSun) * 0.8 + 0.25, 0., 1.);
  float fwd = pow(max(dot(rd, uSun), 0.), 6.);
  float dens = smoothstep(-30., 80., pos.y - uCloudSea);
  vec3 shadow = uSkyTop * 0.5 + uFogCol * 0.35;
  vec3 lit = uSunCol * 1.45 + 0.1;
  vec3 col = mix(shadow * (0.7 + 0.3 * dens), lit, dif * (0.35 + 0.65 * dens));
  col += uSunCol * fwd * 0.6;
  return col;
}
vec3 shade(vec3 pos, vec3 rd, float t, bool cheap){
  if (uCloudSea > -900. && cloudTop(pos.xz) >= terrain(pos.xz, 9) - 0.5) return shadeCloud(pos, rd, t);
  vec3 n = calcNormal(pos, t);
  float hgt = pos.y;
  float slope = n.y;
  vec3 alb;
  float nn = fbm(pos.xz * 0.02, 4);
  if (uMode < 0.5) {
    alb = mix(uRock, uRock2, smoothstep(-0.3, 0.3, nn + fbm(pos.xz * 0.15, 3) * 0.5));
    // strata
    alb *= 0.93 + 0.07 * sin(hgt * 0.06 + nn * 9.);
    float grass = smoothstep(0.78, 0.9, slope) * smoothstep(uSnow * 0.7 + 40., uSnow * 0.4 - 40., hgt) * uGrassAmt;
    alb = mix(alb, uGrass * (0.8 + 0.4 * fbm(pos.xz * 0.08, 3)), grass);
    // snow: depends on height, slope and noise
    float sn = smoothstep(uSnow - 30., uSnow + 60., hgt + nn * 120.) * smoothstep(0.45, 0.7, slope + 0.1 * nn);
    alb = mix(alb, vec3(0.92, 0.94, 0.98), sn);
    // sand near water
    if (uWaterH > -900.) alb = mix(alb, uSand, smoothstep(uWaterH + 6., uWaterH + 1., hgt) * 0.8);
  } else {
    alb = uSand * (0.55 + 0.1 * nn);
    alb = mix(alb, uRock, smoothstep(0.65, 0.4, slope) * 0.25);
  }
  float dif = clamp(dot(n, uSun), 0., 1.);
  float sha = (dif > 0.001 && !cheap) ? softShadow(pos + n * 1.5, uSun) : 1.;
  float amb = clamp(0.5 + 0.5 * n.y, 0., 1.);
  float bac = clamp(dot(n, normalize(vec3(-uSun.x, 0., -uSun.z))), 0., 1.);
  vec3 lin = uSunCol * dif * sha * 2.6;
  lin += (uSkyTop * amb * 0.32 + uSkyHor * amb * 0.12) * (uMode < 0.5 ? 1. : 2.4);
  lin += uSunCol * bac * 0.12 * (1. - sha * 0.5);
  vec3 col = alb * lin;
  if (uCloudSea > -900.) { float ct = cloudTop(pos.xz); col = mix(col, uSkyTop * 0.5 + uFogCol * 0.35 + uSunCol * 0.25, smoothstep(ct + 45., ct - 5., pos.y) * 0.85); }
  // snow sparkle / specular
  if (uMode < 0.5) col += uSunCol * pow(clamp(dot(reflect(rd, n), uSun), 0., 1.), 24.) * 0.25 * sha * step(0.8, alb.b);
  return col;
}

vec3 applyFog(vec3 col, vec3 ro, vec3 rd, float t){
  float fo = 1. - exp(-t * uHaze * (uMode < 0.5 ? 0.00011 : 0.00035));
  // valley fog: denser at low altitude
  float hf = uMode < 0.5 ? clamp(exp(-(ro.y + rd.y * t * 0.5 + 60.) * 0.006) * (1. - exp(-t * 0.0006)) * uHaze * 0.7, 0., 1.) : 0.;
  fo = clamp(fo + hf * 0.5, 0., 1.);
  float s = max(dot(rd, uSun), 0.);
  vec3 fc = mix(uFogCol, uSunCol, pow(s, 6.) * 0.6);
  return mix(col, fc, fo);
}

void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  // camera
  float gh = terrain(uCamXZ, 10);
  float camY = gh + uCamH;
  if (uWaterH > -900.) camY = max(camY, uWaterH + uCamH * 0.7);
  if (uCloudSea > -900.) camY = max(camY, uCloudSea + 70. + uCamH);
  vec3 ro = vec3(uCamXZ.x, camY, uCamXZ.y);
  vec3 fw = normalize(vec3(sin(uYaw), uPitch, cos(uYaw)));
  vec3 rt = normalize(cross(vec3(0., 1., 0.), fw));
  vec3 up = cross(fw, rt);
  vec3 rd = normalize(fw * uFocal + uv.x * rt + uv.y * up);

  float tmax = uMode < 0.5 ? 12000. : 4000.;
  float t = march(ro, rd, tmax, uMode < 0.5 ? 9 : 7, 320);
  float tw = 1e9;
  if (uWaterH > -900. && rd.y < 0.) tw = (uWaterH - ro.y) / rd.y;
  vec3 col;
  if (tw < t && tw < tmax) {
    vec3 pos = ro + rd * tw;
    vec2 wp = pos.xz * 0.08;
    float e = 0.6;
    float ripple = 0.10 * exp(-tw * 0.0008);
    vec3 n = normalize(vec3(gnoise(wp + vec2(e, 0.)) - gnoise(wp - vec2(e, 0.)), 6., gnoise(wp + vec2(0., e)) - gnoise(wp - vec2(0., e))) + vec3(0., 0., 0.) );
    n = normalize(mix(vec3(0., 1., 0.), n, ripple * 8.));
    vec3 rr = reflect(rd, n);
    float t2 = march(pos + vec3(0., 0.5, 0.), rr, tmax, 7, 160);
    vec3 rc;
    if (t2 < tmax) { vec3 p2 = pos + rr * t2; rc = applyFog(shade(p2, rr, t2, true), pos, rr, t2); }
    else rc = sky(rr);
    float fres = 0.25 + 0.75 * pow(1. - max(dot(-rd, n), 0.), 4.);
    col = mix(uWaterCol * (0.4 + 0.6 * clamp(uSun.y * 2., 0., 1.)), rc, clamp(fres + 0.35, 0., 0.95));
    col += uSunCol * pow(max(dot(rr, uSun), 0.), 300.) * 3.;
    col = applyFog(col, ro, rd, tw);
  } else if (t < tmax) {
    vec3 pos = ro + rd * t;
    col = shade(pos, rd, t, false);
    col = applyFog(col, ro, rd, t);
  } else {
    col = sky(rd);
  }
  col *= uExposure * 0.85;
  col = aces(col);
  col = sat(col, 1.12);
  fragColor = vec4(col + dither(fc), 1.);
}`;

  // A tiny GPU probe: terrain heights along the view of candidate cameras, packed into RGB
  const PROBE_FS = TERRAIN_FS.slice(0, TERRAIN_FS.indexOf('void main(){')) + `
uniform float uCand[72];
void main(){
  int i = int(gl_FragCoord.x);
  int j = int(gl_FragCoord.y);
  float dists[12] = float[12](0., 40., 80., 150., 250., 400., 650., 1000., 1600., 2500., 4000., 6000.);
  vec2 dir = vec2(sin(uCand[i * 3 + 2]), cos(uCand[i * 3 + 2]));
  float h = terrain(vec2(uCand[i * 3], uCand[i * 3 + 1]) + dir * dists[j], 8);
  float v = floor(clamp((h + 800.) / 1600., 0., 1.) * 16777215.);
  float r = floor(v / 65536.);
  float g = floor((v - r * 65536.) / 256.);
  float b = v - r * 65536. - g * 256.;
  fragColor = vec4(r / 255., g / 255., b / 255., 1.);
}`;
  const PROBE_D = [0, 40, 80, 150, 250, 400, 650, 1000, 1600, 2500, 4000, 6000];
  async function probeTerrain(cands, rough, mode = 0) {
    const K = cands.length;
    const c = document.createElement('canvas'); c.width = K; c.height = 12;
    const x = c.getContext('2d', { willReadFrequently: true });
    const flat = new Float32Array(72);
    cands.forEach((q, i) => { flat[i * 3] = q.x; flat[i * 3 + 1] = q.z; flat[i * 3 + 2] = q.yaw; });
    await A.shade(x, PROBE_FS, { uMode: mode, uRough: rough, uCand: flat }, { tile: 64, cancelled: () => false, progress: () => {}, yield: async () => {} });
    const d = x.getImageData(0, 0, K, 12).data;
    return cands.map((q, i) => PROBE_D.map((_, j) => { const k = ((11 - j) * K + i) * 4; return ((d[k] * 65536 + d[k + 1] * 256 + d[k + 2]) / 16777215) * 1600 - 800; }));
  }
  /** Score a camera: open foreground, mountains on the horizon, and the lake or clouds in view when asked for. */
  function scoreView(h, camH, floor, waterH, cloudSea) {
    let camY = h[0] + camH;
    if (floor === 'lake') camY = Math.max(camY, waterH + camH * 0.7);
    if (floor === 'clouds') camY = Math.max(camY, cloudSea + 70 + camH);
    let s = 0, far = -1;
    for (let j = 1; j < 12; j++) {
      const ang = Math.atan2(h[j] - camY, PROBE_D[j]);
      if (PROBE_D[j] <= 400 && ang > 0.02) s -= (ang - 0.02) * (PROBE_D[j] <= 150 ? 80 : 40);
      if (PROBE_D[j] >= 1000) far = Math.max(far, ang);
    }
    s += far > 0.01 ? Math.min(far, 0.2) * 20 : -2;
    if (far > 0.32) s -= (far - 0.32) * 25;
    if (floor === 'lake') { let below = 0; for (let j = 3; j <= 9; j++) if (h[j] < waterH) below++; s += below >= 1 && below <= 5 ? 2.5 : below === 0 ? -3 : 0; }
    if (floor === 'clouds') { let below = 0, above = 0; for (let j = 4; j <= 10; j++) if (h[j] < cloudSea + 30) below++; for (let j = 7; j < 12; j++) if (h[j] > cloudSea + 60) above++; s += below >= 2 ? 2 : -2; s += above >= 1 ? 1.5 : -1; }
    return s;
  }

  const TIMES = {
    'Golden hour': { el: 0.14, sun: '#ffc98a', top: '#3f6fb0', hor: '#f3c9a0', fog: '#d6b596', exp: 1.05 },
    'Sunrise': { el: 0.06, sun: '#ffab73', top: '#4b6aa6', hor: '#ffcdb5', fog: '#e8c2b4', exp: 1.1 },
    'Midday': { el: 0.85, sun: '#fff3e0', top: '#2c66c9', hor: '#b8d4f0', fog: '#bcd0e4', exp: 0.95 },
    'Sunset': { el: 0.035, sun: '#ff8247', top: '#2b3c78', hor: '#ff9f6e', fog: '#d99079', exp: 1.15 },
    'Alpenglow': { el: 0.02, sun: '#ff7c9c', top: '#2e2f6e', hor: '#f3a2bf', fog: '#c890ac', exp: 1.2 },
    'Blue hour': { el: -0.02, sun: '#8c95ff', top: '#101a3f', hor: '#56679f', fog: '#3e4c80', exp: 1.5 },
    'Moody': { el: 0.35, sun: '#e6ddd0', top: '#56606b', hor: '#a5aeb5', fog: '#97a1a9', exp: 1, clouds: 0.85 },
  };
  const SEASONS = {
    'Summer': { rock: '#6b625a', rock2: '#8c8378', grass: '#4d6b2e', sand: '#c9b48c', snow: 180, grassAmt: 1, water: '#1d4a5c' },
    'Autumn': { rock: '#6e5d50', rock2: '#8f7b68', grass: '#a3622a', sand: '#c9ab84', snow: 230, grassAmt: 1, water: '#21424f' },
    'Winter': { rock: '#5a5d63', rock2: '#7b7f86', grass: '#6b7560', sand: '#bfb9ae', snow: 20, grassAmt: 0.4, water: '#1a3442' },
    'Canyon': { rock: '#9c4f2e', rock2: '#c27a4a', grass: '#7a7a42', sand: '#d9a877', snow: 900, grassAmt: 0.35, water: '#28525a' },
  };
  const timeOpts = [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(TIMES).map((k) => ({ value: k, label: k })));

  function sunVec(el, az) {
    const ce = Math.cos(el);
    const v = [Math.sin(az) * ce, Math.sin(Math.max(el, -0.08)), Math.cos(az) * ce];
    const l = Math.hypot(...v);
    return v.map((x) => x / l);
  }

  A.register({
    id: 'alpine', name: 'Alpine Peaks', category: 'Nature', blurb: 'Snowy mountains, lakes and light in 3D',
    fx: { grain: 0.1, vignette: 0.15 },
    params: [
      P.select('time', 'Light', timeOpts, 'auto'),
      P.select('season', 'Season', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SEASONS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.select('floor', 'Below', [{ value: 'auto', label: 'Surprise me' }, { value: 'lake', label: 'Lake' }, { value: 'clouds', label: 'Sea of clouds' }, { value: 'valley', label: 'Valley' }], 'auto'),
      P.range('height', 'Camera height', 0.1, 1, 0.35),
      P.range('rough', 'Ruggedness', 0.6, 1.4, 1),
      P.range('haze', 'Haze', 0, 2, 0.8),
      P.range('clouds', 'Clouds', 0, 1, 0.45),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const tm = TIMES[rng.or(p.time, rng.weighted([['Golden hour', 3], ['Sunrise', 2], ['Midday', 1.5], ['Sunset', 3], ['Alpenglow', 2], ['Blue hour', 1], ['Moody', 1]]), p.time)];
      const se = SEASONS[rng.or(p.season, rng.weighted([['Summer', 3], ['Autumn', 2], ['Winter', 2], ['Canyon', 1]]), p.season)];
      const floor = rng.or(p.floor, rng.weighted([['lake', 4], ['clouds', 3], ['valley', 2]]), (p.floor || 'lake'));
      const waterH = rng.range(-110, -40), cloudSea = rng.range(0, 90), camH = 10 + p.height * 120;
      // try 24 camera spots and keep the one with the best view
      const cands = [];
      for (let i = 0; i < 24; i++) cands.push({ x: rng.range(-4000, 4000), z: rng.range(-4000, 4000), yaw: rng.range(0, 6.28) });
      let best = cands[0];
      try {
        const hs = await probeTerrain(cands, p.rough);
        let bs = -1e9;
        hs.forEach((h, i) => { const sc = scoreView(h, camH, floor, waterH, cloudSea) + rng.random() * 0.3; if (sc > bs) { bs = sc; best = cands[i]; } });
      } catch (e) { console.warn('terrain probe failed', e); }
      const yaw = best.yaw;
      // light direction: side light most often, sometimes from behind the camera, sometimes dramatic backlight
      const lightKind = rng.weighted([['side', 4], ['front', 3], ['back', 2]]);
      const sunAz = yaw + (lightKind === 'back' ? rng.range(-0.7, 0.7) : lightKind === 'side' ? rng.sign() * rng.range(0.9, 1.7) : Math.PI + rng.range(-0.8, 0.8));
      await t.shade(TERRAIN_FS, {
        uMode: 0, uSun: sunVec(tm.el, sunAz), uSunCol: f(tm.sun), uSkyTop: f(tm.top), uSkyHor: f(tm.hor), uFogCol: f(tm.fog),
        uRock: f(se.rock), uRock2: f(se.rock2), uGrass: f(se.grass), uSand: f(se.sand), uWaterCol: f(se.water),
        uSnow: se.snow + rng.range(-40, 40), uGrassAmt: se.grassAmt,
        uWaterH: floor === 'lake' ? waterH : -1000, uCloudSea: floor === 'clouds' ? cloudSea : -1000, uClouds: tm.clouds !== undefined ? Math.max(p.clouds, tm.clouds) : p.clouds,
        uHaze: p.haze, uCamH: camH, uYaw: yaw, uPitch: rng.range(-0.06, 0.04) - p.height * 0.05,
        uRough: p.rough, uExposure: tm.exp, uCamXZ: [best.x, best.z], uFocal: rng.range(1.3, 1.9),
      }, { tile: 384 });
    },
  });

  A.register({
    id: 'dunes', name: 'Desert Dunes', category: 'Nature', blurb: 'Wind-carved sand under a low sun',
    fx: { grain: 0.15, vignette: 0.2 },
    params: [
      P.select('time', 'Light', timeOpts, 'auto'),
      P.select('sand', 'Sand', [{ value: 'auto', label: 'Surprise me' }, { value: 'gold', label: 'Golden' }, { value: 'red', label: 'Red' }, { value: 'white', label: 'White' }, { value: 'peach', label: 'Peach' }], 'auto'),
      P.range('height', 'Camera height', 0.05, 1, 0.3),
      P.range('haze', 'Haze', 0, 2, 0.6),
      P.range('clouds', 'Clouds', 0, 1, 0.2),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const tm = TIMES[rng.or(p.time, rng.weighted([['Golden hour', 3], ['Sunrise', 2], ['Sunset', 3], ['Midday', 1], ['Blue hour', 0.6]]), p.time)];
      const sands = { gold: '#d9a25e', red: '#c4693a', white: '#e8ddd0', peach: '#e8a98a' };
      const sand = sands[rng.or(p.sand, rng.pick(Object.keys(sands)), p.sand)];
      // dunes run across the world vector (0.94, 0.34): light them across the crests, look along them
      const azG = Math.atan2(0.94, 0.34);
      const flipSide = rng.chance(0.5); // keep the random sequence stable
      const sunAz = azG + Math.PI + rng.range(-0.45, 0.45); // light the long windward slopes; slip faces fall into shadow
      const camH = 25 + p.height * 90;
      // try 24 viewpoints; keep the one that sees the most dune relief without a dune blocking the lens
      const cands = [];
      // look downwind (toward the slip faces' backs) so the sunlit windward slopes face the camera
      for (let i = 0; i < 24; i++) cands.push({ x: rng.range(-3000, 3000), z: rng.range(-3000, 3000), yaw: azG + rng.sign() * (Math.PI / 2 - rng.range(0.3, 1.0)) });
      let best = cands[0];
      try {
        const hs = await probeTerrain(cands, 1, 1);
        let bs = -1e9;
        hs.forEach((hh, i) => {
          const camY = hh[0] + camH;
          let relief = 0, block = 0;
          for (let j = 2; j < 10; j++) relief += Math.abs(hh[j] - hh[j - 1]);
          for (let j = 1; j < 7; j++) { const a = Math.atan2(hh[j] - camY, PROBE_D[j]); if (a > -0.04) block += (a + 0.04) * 120; }
          // standing on a crest gives the best view down the dune field
          relief += Math.max(0, hh[0] - (hh[1] + hh[2]) / 2) * 0.5;
          const sc = relief - block + rng.random() * 2;
          if (sc > bs) { bs = sc; best = cands[i]; }
        });
      } catch (e) { console.warn('dune probe failed', e); }
      const yaw = best.yaw;
      await t.shade(TERRAIN_FS, {
        uMode: 1, uSun: sunVec(Math.min(tm.el, 0.22) + 0.04, sunAz), uSunCol: f(tm.sun), uSkyTop: f(tm.top), uSkyHor: f(tm.hor), uFogCol: f(tm.fog),
        uRock: f('#7a5236'), uRock2: f('#8a6040'), uGrass: f('#6b6b3a'), uSand: f(sand), uWaterCol: f('#224'),
        uSnow: 1e4, uGrassAmt: 0, uWaterH: -1000, uCloudSea: -1000, uClouds: p.clouds, uHaze: p.haze * 0.7, uCamH: camH,
        uYaw: yaw, uPitch: rng.range(-0.16, -0.07), uRough: 1, uExposure: tm.exp * 0.95, uCamXZ: [best.x, best.z], uFocal: rng.range(1.4, 2),
      }, { tile: 384 });
    },
  });

  /* ======================= MOUNTAIN LAYERS (2D) ======================= */
  const LAYER_LOOKS = {
    'Dusk': { sky: ['#2d1e4a', '#a3487a', '#f59a7a'], sun: '#ffe1b0', far: '#c77b96', near: '#1d1230' },
    'Golden': { sky: ['#f7d08a', '#f4a259', '#e76f51'], sun: '#fff4d6', far: '#e7a36d', near: '#3d1f1a' },
    'Mist': { sky: ['#cfdde6', '#e7eef2', '#f6f3ee'], sun: '#ffffff', far: '#b4c7d4', near: '#25384a' },
    'Rose': { sky: ['#f7c6c7', '#f9dcc4', '#fcefe5'], sun: '#fff8f0', far: '#e3a7b0', near: '#5a2e44' },
    'Forest': { sky: ['#d8e9d6', '#eef4e3', '#fbf8ea'], sun: '#fffbe8', far: '#a9c4a4', near: '#16301f' },
    'Night': { sky: ['#050a1f', '#14254d', '#2f4a7a'], sun: '#f4f1e1', far: '#3c5683', near: '#03050d', moon: true },
    'Ember': { sky: ['#1a0a12', '#7a1f2b', '#f2643a'], sun: '#ffd27a', far: '#a8433b', near: '#120508' },
    'Arctic': { sky: ['#9ad1e6', '#cfeaf2', '#f2fafc'], sun: '#ffffff', far: '#9cc3d6', near: '#1c3d56' },
  };
  A.register({
    id: 'layers', name: 'Mountain Layers', category: 'Nature', blurb: 'Misty ridges fading into the distance',
    fx: { grain: 0.2, vignette: 0.1 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(LAYER_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('layers', 'Layers', 3, 9, 6, 1),
      P.range('rough', 'Ruggedness', 0, 1, 0.55),
      P.range('mist', 'Mist', 0, 1, 0.6),
      P.toggle('trees', 'Trees', true),
      P.toggle('birds', 'Birds', true),
      P.toggle('lake', 'Reflection', false),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = LAYER_LOOKS[rng.or(p.look, rng.pick(Object.keys(LAYER_LOOKS)), p.look)];
      const sky = lk.sky.map(C.hex);
      const lakeY = p.lake ? h * rng.range(0.7, 0.78) : h;
      const H = lakeY;
      // sky
      ctx.fillStyle = A.draw.vgrad(ctx, 0, H, [[0, C.rgba(sky[0])], [0.55, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, H);
      // stars at night
      if (lk.moon) {
        for (let i = 0; i < 500 * t.aspect; i++) {
          const x = rng.random() * w, y = Math.pow(rng.random(), 1.4) * H * 0.75, r = u * 0.0008 * (0.4 + Math.pow(rng.random(), 6) * 3);
          ctx.fillStyle = `rgba(255,255,255,${rng.range(0.3, 0.95)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        }
      }
      // sun / moon with glow
      const sx = w * rng.range(0.2, 0.8), sy = H * rng.range(0.16, 0.3), sr = u * rng.range(0.04, 0.08);
      const sunC = C.hex(lk.sun);
      let g = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 9);
      g.addColorStop(0, C.rgba(sunC, 0.55)); g.addColorStop(0.3, C.rgba(sunC, 0.12)); g.addColorStop(1, C.rgba(sunC, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, H);
      ctx.fillStyle = C.rgba(sunC, 0.95); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 7); ctx.fill();
      if (lk.moon) { ctx.fillStyle = 'rgba(180,180,170,0.18)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(sx + rng.range(-0.5, 0.5) * sr, sy + rng.range(-0.5, 0.5) * sr, sr * rng.range(0.1, 0.25), 0, 7); ctx.fill(); } }
      // soft clouds
      for (let i = 0; i < 7; i++) {
        const cy = H * rng.range(0.15, 0.55), cx = rng.random() * w, cw = u * rng.range(0.3, 0.8), ch = cw * rng.range(0.05, 0.1);
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw / 2);
        cg.addColorStop(0, C.rgba(C.lerp(sky[2], [255, 255, 255], 0.4), 0.35)); cg.addColorStop(1, C.rgba(sky[2], 0));
        ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ch / (cw / 2)); ctx.translate(-cx, -cy); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, cw / 2, 0, 7); ctx.fill(); ctx.restore();
      }
      const far = C.hex(lk.far), near = C.hex(lk.near);
      const n = p.layers;
      const off = rng.range(0, 999);
      for (let L = 0; L < n; L++) {
        const k = n === 1 ? 1 : L / (n - 1); // 0 far .. 1 near
        const col = C.lerp(far, near, Math.pow(k, 1.1));
        const base = H * (0.42 + 0.5 * Math.pow(k, 0.9)) + (p.lake ? -H * 0.04 : 0);
        const amp = u * (0.16 - 0.06 * k) * (0.6 + 0.8 * p.rough);
        const pts = [];
        const N = 260;
        const freq = (1.2 + k * 1.6) * (0.7 + p.rough * 0.8);
        for (let i = 0; i <= N; i++) {
          const x = (i / N) * w;
          const xx = (x / u) * freq;
          let v = 0, a = 1, fq = 1, nrm = 0;
          for (let o = 0; o < 6; o++) {
            const nv = noise.n2(xx * fq + off + L * 13.7, L * 3.1);
            v += a * (o < 2 ? nv : (1 - Math.abs(nv)) * 2 - 1) * (o < 2 ? 1 : p.rough);
            nrm += a; a *= 0.5; fq *= 2.2;
          }
          pts.push([x, base - (v / nrm + 0.4) * amp]);
        }
        ctx.fillStyle = C.rgba(col);
        ctx.beginPath(); ctx.moveTo(0, H); pts.forEach((pt) => ctx.lineTo(pt[0], pt[1])); ctx.lineTo(w, H); ctx.closePath(); ctx.fill();
        // trees on the nearer ridges
        if (p.trees && k > 0.45) {
          const cnt = Math.round(t.aspect * 90 * k);
          for (let i = 0; i < cnt; i++) {
            const idx = rng.int(0, N);
            const [x, y] = pts[idx];
            if (rng.chance(0.55)) A.draw.pine(ctx, x, y + u * 0.004, u * rng.range(0.012, 0.035) * (0.5 + k), C.rgba(col));
          }
        }
        // mist band in front of this layer
        if (L < n - 1 && p.mist > 0) {
          const mg = ctx.createLinearGradient(0, base - amp * 0.6, 0, base + amp * 0.4);
          const mc = C.lerp(sky[2], [255, 255, 255], 0.15);
          mg.addColorStop(0, C.rgba(mc, 0)); mg.addColorStop(1, C.rgba(mc, 0.45 * p.mist * (1 - k * 0.6)));
          ctx.fillStyle = mg; ctx.fillRect(0, base - amp * 0.6, w, amp + H * 0.2);
        }
      }
      // birds
      if (p.birds) {
        const flock = rng.int(3, 9), bx = w * rng.range(0.2, 0.8), by = H * rng.range(0.18, 0.38);
        ctx.strokeStyle = C.rgba(near, 0.8); ctx.lineCap = 'round';
        for (let i = 0; i < flock; i++) {
          const x = bx + rng.gauss(0, u * 0.07), y = by + rng.gauss(0, u * 0.035), s = u * rng.range(0.006, 0.013);
          ctx.lineWidth = Math.max(1, s * 0.22);
          ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.3); ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.3); ctx.stroke();
        }
      }
      // reflection
      if (p.lake) {
        const rh = h - lakeY;
        ctx.save();
        ctx.translate(0, lakeY * 2); ctx.scale(1, -1);
        ctx.drawImage(ctx.canvas, 0, lakeY - rh, w, rh, 0, lakeY - rh, w, rh);
        ctx.restore();
        const wg = ctx.createLinearGradient(0, lakeY, 0, h);
        wg.addColorStop(0, C.rgba(near, 0.25)); wg.addColorStop(1, C.rgba(near, 0.65));
        ctx.fillStyle = wg; ctx.fillRect(0, lakeY, w, rh);
        ctx.strokeStyle = C.rgba(C.lerp(sky[2], [255, 255, 255], 0.3), 0.25);
        for (let i = 0; i < 140; i++) {
          const yy = lakeY + Math.pow(rng.random(), 1.5) * rh, xx = rng.random() * w, ll = u * rng.range(0.01, 0.08) * (1 + (yy - lakeY) / rh);
          ctx.lineWidth = Math.max(1, u * 0.0012);
          ctx.beginPath(); ctx.moveTo(xx - ll / 2, yy); ctx.lineTo(xx + ll / 2, yy); ctx.stroke();
        }
        ctx.fillStyle = C.rgba(C.lerp(sky[2], [255, 255, 255], 0.5), 0.5);
        ctx.fillRect(0, lakeY - Math.max(1, u * 0.001), w, Math.max(1, u * 0.0015));
      }
    },
  });

  /* ======================= AURORA ======================= */
  const AURORA_FS = `
uniform vec3 uA1, uA2, uA3, uSkyTop, uSkyLow;
uniform float uInt, uHorizon, uWaterY, uStars, uCurtains, uHeight;
vec3 auroraAt(vec2 uv){
  vec3 acc = vec3(0.);
  for (int c = 0; c < 4; c++){
    if (float(c) >= uCurtains) break;
    float fc = float(c);
    float sx = uv.x * (0.7 + 0.25 * fc) + uSeed.x * 20. + fc * 7.3 + uTime * (0.03 + 0.015 * fc);
    float y0 = uHorizon + 0.12 + 0.1 * fc + 0.28 * fbm(vec2(sx * 0.9, fc * 3.1 + uSeed.y * 10.), 5) + 0.07 * sin(sx * 2.1 + fc * 2.);
    float dy = uv.y - y0;
    if (dy < -0.02) continue;
    float edge = smoothstep(-0.02, 0.012, dy);
    float hgt = uHeight * (0.22 + 0.12 * fbm(vec2(sx * 1.7, fc), 3));
    float fade = exp(-max(dy, 0.) / hgt);
    float rays = 0.35 + 0.65 * smoothstep(-0.25, 0.45, fbm(vec2(sx * 34. + dy * 3., fc * 9. + uTime * 0.25), 4));
    float fine = 0.7 + 0.3 * gnoise(vec2(sx * 90., dy * 2.));
    // curtains come and go along their length: bright folds separated by dark gaps
    float bright = 1.7 * pow(smoothstep(-0.1, 0.45, fbm(vec2(sx * 1.1 + 3., fc * 1.7), 4)), 1.6);
    vec3 col = mix(uA1, uA2, smoothstep(0.0, hgt * 1.4, dy));
    col = mix(col, uA3, smoothstep(hgt * 1.2, hgt * 3., dy) * 0.8);
    float lowGlow = exp(-max(dy, 0.) / 0.012) * 0.6;
    acc += col * edge * fade * rays * fine * bright * (0.9 - fc * 0.15) + uA1 * lowGlow * edge * 0.6 * bright;
  }
  return acc * uInt;
}
vec3 skyAt(vec2 uv, vec2 fcoord){
  float y = uv.y;
  vec3 col = mix(uSkyLow, uSkyTop, smoothstep(uHorizon - 0.05, uHorizon + 0.7, y));
  col += starField(vec2(uv.x * uRes.y / uRes.y, y) + uSeed.zw * 5., uStars, 1., uSeed.w) * smoothstep(uHorizon, uHorizon + 0.15, y);
  vec3 au = auroraAt(uv);
  col += au * 1.2;
  col += uA1 * 0.06 * exp(-(y - uHorizon) * 6.) * uInt;
  return col;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = vec2((fc.x - 0.5 * uRes.x) / uRes.y, fc.y / uRes.y);
  vec3 col;
  if (uv.y >= uWaterY) col = skyAt(uv, fc);
  else {
    float d = uWaterY - uv.y;
    vec2 ruv = vec2(uv.x + 0.004 * gnoise(vec2(uv.x * 8., d * 220.)), uWaterY + d * 1.0);
    col = skyAt(ruv, fc) * 0.55;
    col = mix(col, uSkyLow * 0.4, 0.2);
  }
  col = 1. - exp(-col * 1.5);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const AURORA_LOOKS = {
    'Classic green': ['#2dff9a', '#5ce6c8', '#b85cff'],
    'Emerald & rose': ['#3dff8f', '#ff5fa2', '#7a3cff'],
    'Violet storm': ['#8a5cff', '#ff4fd8', '#4f9dff'],
    'Teal & gold': ['#29e6d0', '#ffd75e', '#ff7a5c'],
    'Crimson': ['#ff3d5e', '#ff9a5e', '#8a3cff'],
  };
  A.register({
    animated: true,
    id: 'aurora', name: 'Northern Lights', category: 'Nature', blurb: 'Aurora curtains over a frozen lake',
    fx: { grain: 0.15, vignette: 0.25 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(AURORA_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('int', 'Intensity', 0.3, 2.2, 1.35),
      P.range('curtains', 'Curtains', 1, 4, 3, 1),
      P.range('height', 'Height', 0.5, 2, 1),
      P.range('stars', 'Stars', 0, 2, 1),
      P.toggle('lake', 'Lake reflection', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = AURORA_LOOKS[rng.or(p.look, rng.pick(Object.keys(AURORA_LOOKS)), p.look)].map(f);
      const horizon = rng.range(0.22, 0.32);
      const waterY = p.lake ? horizon - rng.range(0.03, 0.06) : -1;
      await t.shade(AURORA_FS, {
        uA1: lk[0], uA2: lk[1], uA3: lk[2], uSkyTop: f('#01030a'), uSkyLow: f(rng.pick(['#0a1a2e', '#0c1424', '#101a33'])),
        uInt: p.int, uHorizon: horizon, uWaterY: waterY, uStars: p.stars, uCurtains: p.curtains, uHeight: p.height,
      });
      // silhouettes: hills + pines (drawn on a layer so it can be mirrored)
      const layer = document.createElement('canvas'); layer.width = w; layer.height = h;
      const lc = layer.getContext('2d');
      const shore = h * (1 - (p.lake ? waterY : horizon));
      const dark = '#020409';
      const hills = A.ridge(t, shore - u * 0.01, u * 0.06, 0.5);
      lc.fillStyle = '#050a14';
      lc.beginPath(); A.draw.smoothPath(lc, hills, false); lc.lineTo(w, shore); lc.lineTo(0, shore); lc.closePath(); lc.fill();
      // snow glow on hills
      const sg = lc.createLinearGradient(0, shore - u * 0.12, 0, shore);
      sg.addColorStop(0, 'rgba(120,160,200,0.08)'); sg.addColorStop(1, 'rgba(120,160,200,0)');
      lc.fillStyle = sg; lc.globalCompositeOperation = 'source-atop'; lc.fillRect(0, 0, w, shore); lc.globalCompositeOperation = 'source-over';
      const cnt = Math.round(70 * t.aspect);
      for (let i = 0; i < cnt; i++) {
        const x = rng.random() * w;
        const cluster = Math.sin((x / w) * 9 + rng.range(0, 0.4)) > -0.2;
        if (!cluster) continue;
        const hh = u * rng.range(0.03, 0.1);
        A.draw.pine(lc, x, shore + 1, hh, dark);
      }
      if (!p.lake) { lc.fillStyle = dark; lc.fillRect(0, shore, w, h - shore); }
      ctx.drawImage(layer, 0, 0);
      if (p.lake) {
        const rh = h - shore;
        ctx.save(); ctx.globalAlpha = 0.85;
        ctx.translate(0, shore * 2); ctx.scale(1, -1);
        ctx.drawImage(layer, 0, shore - rh, w, rh, 0, shore - rh, w, rh);
        ctx.restore();
        // ice / snow foreground strip
        const ig = ctx.createLinearGradient(0, h - rh * 0.25, 0, h);
        ig.addColorStop(0, 'rgba(8,14,24,0)'); ig.addColorStop(1, 'rgba(8,14,24,0.9)');
        ctx.fillStyle = ig; ctx.fillRect(0, h - rh * 0.25, w, rh * 0.25);
      }
    },
  });

  /* ======================= OCEAN ======================= */
  const OCEAN_FS = `
uniform vec3 uSun, uSunCol, uSkyTop, uSkyHor, uSea, uCloudLit, uCloudDark;
uniform float uClouds, uWaves, uHor, uSunSize, uNight, uExposure;
float waveH(vec2 p){
  float h = 0.;
  h += sin(dot(p, vec2(0.9, 0.4)) * 0.6 + gnoise(p * 0.08) * 3.) * 0.6;
  h += sin(dot(p, vec2(-0.5, 0.9)) * 1.1 + gnoise(p * 0.12 + 4.) * 3.) * 0.3;
  h += fbm(p * 0.35, 5) * 1.2;
  h += gnoise(p * 2.3) * 0.12;
  return h;
}
vec3 sky(vec3 rd){
  float y = max(rd.y, 0.);
  vec3 c = mix(uSkyHor, uSkyTop, pow(clamp(y / 0.34, 0., 1.), 0.75));
  float s = max(dot(rd, uSun), 0.);
  c += uSunCol * (pow(s, 40.) * 0.55 + pow(s, 8.) * 0.16) * (1. - y) + uSunCol * pow(s, 300.) * 0.8;
  if (uNight > 0.5) c += starField(rd.xy / (rd.z + 1.2) * 4. + uSeed.xy, 1.2, 0.8, uSeed.z) * smoothstep(0.02, 0.2, rd.y);
  vec2 cuv = rd.xz / (rd.y + 0.05) * 0.9 + uSeed.zw * 20. + vec2(0.04, 0.01) * uTime;
  float cl = fbm(cuv + vec2(fbm(cuv * 0.7 + 3., 3)) * 0.9, 7);
  float cov = smoothstep(0.52 - uClouds * 0.42, 0.78 - uClouds * 0.32, cl + 0.25);
  float lit = smoothstep(-0.2, 0.35, fbm(cuv + uSun.xz * 0.35, 5) - cl * 0.6);
  vec3 cc = mix(uCloudDark * 0.8, uCloudLit * 1.1, lit * (0.25 + 0.75 * pow(s, 2.)));
  cc += uSunCol * pow(s, 12.) * 0.8 * (1. - cov * 0.5);
  float cv = cov * smoothstep(0.0, 0.08, rd.y);
  c = mix(c, cc, cv);
  // the sun's disk, tinted by its colour and hidden behind thick cloud
  float disk = smoothstep(1. - 0.00012 * uSunSize, 1. - 0.00006 * uSunSize, s);
  c += mix(uSunCol, vec3(1., 0.97, 0.9), 0.45) * disk * 2.6 * (1. - cv * 0.92);
  return c;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  uv.y -= uHor;
  vec3 ro = vec3(0., 3.2, 0.);
  vec3 rd = normalize(vec3(uv.x, uv.y, 1.6));
  vec3 col;
  if (rd.y >= 0.) col = sky(rd);
  else {
    float t = -ro.y / rd.y;
    vec3 pos = ro + rd * t;
    float e = 0.05 + t * 0.0025;
    float amp = uWaves * exp(-t * 0.004);
    vec2 pp = pos.xz + vec2(-0.6, -1.4) * uTime;
    float hx = waveH(pp + vec2(e, 0.)) - waveH(pp - vec2(e, 0.));
    float hz = waveH(pp + vec2(0., e)) - waveH(pp - vec2(0., e));
    vec3 n = normalize(vec3(-hx * amp, 2. * e, -hz * amp));
    vec3 rr = reflect(rd, n);
    rr.y = abs(rr.y);
    float fres = 0.04 + 0.96 * pow(1. - max(dot(-rd, n), 0.), 5.);
    vec3 refl = sky(rr);
    vec3 water = uSea * (0.35 + 0.65 * clamp(dot(n, normalize(uSun + vec3(0, 1, 0))), 0., 1.));
    // subsurface on wave crests
    water += uSea * 0.6 * clamp(waveH(pp) * 0.4, 0., 1.) * max(dot(rd, uSun), 0.);
    col = mix(water, refl * 0.8, clamp(fres, 0., 1.));
    float glit = pow(max(dot(rr, uSun), 0.), 900.) * 60. + pow(max(dot(rr, uSun), 0.), 90.) * 1.2;
    col += uSunCol * glit;
    // haze toward the horizon
    float hz2 = exp(-abs(rd.y) * 25.);
    col = mix(col, uSkyHor * 0.9 + uSunCol * 0.1 * pow(max(dot(rd, uSun), 0.), 4.), hz2 * 0.85);
  }
  col *= uExposure * 0.78;
  col = aces(col);
  col = sat(col, 1.18);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const SEA_LOOKS = {
    'Sunset': { el: 0.03, sun: '#ff8a3d', top: '#2a3570', hor: '#ff9d6c', sea: '#0c2233', lit: '#ffb27a', dark: '#4a3150', exp: 1.15 },
    'Pink dusk': { el: 0.01, sun: '#ff7fa0', top: '#2b2e6a', hor: '#f7a6b8', sea: '#14203a', lit: '#ffc2d0', dark: '#5a3a64', exp: 1.25 },
    'Golden morning': { el: 0.06, sun: '#ffb24a', top: '#335f9e', hor: '#f2a65e', sea: '#0f3344', lit: '#ffd89a', dark: '#6a5068', exp: 0.85 },
    'Tropical noon': { el: 0.5, sun: '#fff6e6', top: '#1f63c9', hor: '#a8d8f0', sea: '#0a6a7a', lit: '#ffffff', dark: '#b8c8dc', exp: 0.95 },
    'Moonlight': { el: 0.12, sun: '#d6e2ff', top: '#020613', hor: '#1c2a4a', sea: '#020812', lit: '#8a9cc0', dark: '#121a30', exp: 1.2, night: 1, size: 0.7 },
    'Storm': { el: 0.12, sun: '#ffd6a0', top: '#1f262e', hor: '#7a8590', sea: '#121e24', lit: '#c8c0b0', dark: '#2a323c', exp: 1.05, clouds: 1 },
  };
  A.register({
    animated: true,
    id: 'ocean', name: 'Ocean Horizon', category: 'Nature', blurb: 'Sun, sea and glowing clouds',
    fx: { grain: 0.12, vignette: 0.2 },
    params: [
      P.select('look', 'Light', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SEA_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('clouds', 'Clouds', 0, 1, 0.55),
      P.range('waves', 'Waves', 0.1, 1.5, 0.7),
      P.range('horizon', 'Horizon', -0.3, 0.3, -0.08),
      P.range('sun', 'Sun size', 0.5, 4, 1.5),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const lk = SEA_LOOKS[rng.or(p.look, rng.weighted([['Sunset', 3], ['Pink dusk', 2], ['Golden morning', 2], ['Tropical noon', 1.5], ['Moonlight', 1.5], ['Storm', 1]]), p.look)];
      const az = rng.range(-0.35, 0.35);
      const el = lk.el + rng.range(0, 0.04);
      const sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
      await t.shade(OCEAN_FS, {
        uSun: sun, uSunCol: f(lk.sun), uSkyTop: f(lk.top), uSkyHor: f(lk.hor), uSea: f(lk.sea), uCloudLit: f(lk.lit), uCloudDark: f(lk.dark),
        uClouds: lk.clouds !== undefined ? Math.max(lk.clouds, p.clouds) : p.clouds, uWaves: p.waves, uHor: p.horizon, uSunSize: (lk.size || 1) * p.sun * 4,
        uNight: lk.night ? 1 : 0, uExposure: lk.exp,
      }, { tile: 768 });
    },
  });

  /* ======================= MISTY FOREST (2D) ======================= */
  const FOREST_LOOKS = {
    'Morning teal': { sky: ['#e6efe9', '#c9ddd6'], far: '#a8c4bd', near: '#0f2a2a', light: '#fff6d8' },
    'Blue dusk': { sky: ['#cfd8ec', '#8fa3cc'], far: '#8a9cc4', near: '#0c1430', light: '#ffe8d0' },
    'Autumn': { sky: ['#f6e3c8', '#e9b98a'], far: '#d6a07a', near: '#2a1208', light: '#fff0c8' },
    'Emerald': { sky: ['#e0f0d8', '#b7d6a8'], far: '#93b987', near: '#0b2210', light: '#fffbe0' },
    'Smoke': { sky: ['#ecebe8', '#cfcdc8'], far: '#b5b2ad', near: '#1c1b1a', light: '#ffffff' },
    'Rose fog': { sky: ['#f6e1e1', '#e5b9c1'], far: '#d0a0ab', near: '#2e1420', light: '#fff2ec' },
  };
  A.register({
    id: 'forest', name: 'Misty Forest', category: 'Nature', blurb: 'Layers of pines and rays of light',
    fx: { grain: 0.22, vignette: 0.15 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(FOREST_LOOKS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('layers', 'Depth', 3, 8, 5, 1),
      P.range('density', 'Trees', 0.3, 1.5, 0.9),
      P.range('rays', 'Light rays', 0, 1, 0.6),
      P.range('fog', 'Fog', 0, 1, 0.6),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = FOREST_LOOKS[rng.or(p.look, rng.pick(Object.keys(FOREST_LOOKS)), p.look)];
      const s0 = C.hex(lk.sky[0]), s1 = C.hex(lk.sky[1]), far = C.hex(lk.far), near = C.hex(lk.near), light = C.hex(lk.light);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h, [[0, C.rgba(s0)], [1, C.rgba(s1)]]);
      ctx.fillRect(0, 0, w, h);
      const lx = w * rng.range(0.2, 0.8), ly = -h * 0.1;
      const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, u * 1.2);
      glow.addColorStop(0, C.rgba(light, 0.7)); glow.addColorStop(1, C.rgba(light, 0));
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      const n = p.layers;
      for (let L = 0; L < n; L++) {
        const k = L / (n - 1);
        const col = C.lerp(far, near, Math.pow(k, 1.6));
        const ground = h * (0.55 + 0.45 * k) + u * 0.02;
        const cnt = Math.round((8 + 40 * (1 - k)) * t.aspect * p.density);
        const trees = [];
        for (let i = 0; i < cnt; i++) trees.push([rng.range(-0.05, 1.05) * w, u * (0.18 + 0.42 * k * k) * rng.range(0.6, 1.3)]);
        trees.sort((a, b) => a[1] - b[1]);
        for (const [x, ht] of trees) A.draw.pine(ctx, x, ground, ht, C.rgba(col));
        // a gently rolling forest floor hides the trunk bases
        ctx.fillStyle = C.rgba(col);
        ctx.beginPath(); ctx.moveTo(0, h);
        for (let i = 0; i <= 60; i++) { const x = (i / 60) * w; ctx.lineTo(x, ground - u * (0.02 + 0.012 * Math.sin(i * 0.7 + L * 2.1))); }
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        // fog veil after each layer
        if (L < n - 1) {
          const fogC = C.lerp(s1, light, 0.25);
          const fg = ctx.createLinearGradient(0, h * 0.3, 0, h);
          fg.addColorStop(0, C.rgba(fogC, 0.05 * p.fog)); fg.addColorStop(1, C.rgba(fogC, 0.42 * p.fog * (1 - k * 0.5)));
          ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
        }
        // light rays between middle layers
        if (L === Math.floor(n / 2) && p.rays > 0) {
          ctx.save(); ctx.globalCompositeOperation = 'screen';
          const nr = rng.int(5, 11);
          for (let i = 0; i < nr; i++) {
            const a = Math.PI / 2 + rng.range(-0.45, 0.45), wdt = rng.range(0.01, 0.05) * u * 3;
            const len = h * 1.6;
            const ex = lx + Math.cos(a) * len, ey = ly + Math.sin(a) * len;
            const rg = ctx.createLinearGradient(lx, ly, ex, ey);
            rg.addColorStop(0, C.rgba(light, 0.35 * p.rays)); rg.addColorStop(1, C.rgba(light, 0));
            ctx.fillStyle = rg;
            const px = -Math.sin(a), py = Math.cos(a);
            ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ex + px * wdt, ey + py * wdt); ctx.lineTo(ex - px * wdt, ey - py * wdt); ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
      }
    },
  });
})();
