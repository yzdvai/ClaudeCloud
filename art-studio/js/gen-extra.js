/* Aether — more styles: bokeh, cherry blossom, city lights, rolling hills */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;
  const hex = C.hex;
  const fillBg = (ctx, t, rgb) => { ctx.fillStyle = C.rgba(rgb); ctx.fillRect(0, 0, t.w, t.h); };

  /* ============================ BOKEH ============================ */
  const BOKEH = {
    'City night': { bg: ['#05060d', '#141a33'], cols: ['#ffb347', '#ffe0a3', '#ff6b6b', '#6fa8ff', '#ffffff'] },
    'Holiday': { bg: ['#07090a', '#1a1410'], cols: ['#ffcf5c', '#ff4d4d', '#ffe9b0', '#4cd38a', '#ffb000'] },
    'Pastel dream': { bg: ['#2a2340', '#5d4a7a'], cols: ['#ffd1dc', '#c3f0ff', '#fff3b0', '#d7c4ff', '#ffffff'] },
    'Neon': { bg: ['#05010d', '#1b0530'], cols: ['#ff2bd6', '#00f0ff', '#8a5cff', '#ff6a3d', '#ffffff'] },
    'Golden hour': { bg: ['#2b1406', '#7a3e12'], cols: ['#ffd27a', '#fff1c9', '#ffb347', '#ff8c42', '#ffffff'] },
    'Ocean': { bg: ['#020c14', '#06304a'], cols: ['#58e1ff', '#b2f7ff', '#2bd4c0', '#ffffff', '#6aa9ff'] },
  };
  function bokehDisc(ctx, x, y, r, col, alpha, shape, rot) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, C.rgba(col, alpha * 0.55));
    g.addColorStop(0.78, C.rgba(col, alpha * 0.7));
    g.addColorStop(0.92, C.rgba(C.lerp(col, [255, 255, 255], 0.3), alpha * 0.95));
    g.addColorStop(1, C.rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    if (shape === 'round') ctx.arc(x, y, r, 0, TAU);
    else { const n = shape === 'hex' ? 6 : 7; for (let i = 0; i <= n; i++) { const a = rot + (i / n) * TAU; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } }
    ctx.fill();
  }
  A.register({
    animated: true,
    id: 'bokeh', name: 'Bokeh Lights', category: 'Abstract', blurb: 'Out-of-focus lights glowing in the dark',
    fx: { grain: 0.18, vignette: 0.35 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BOKEH).map((k) => ({ value: k, label: k }))), 'auto'),
      P.select('shape', 'Aperture', [{ value: 'round', label: 'Round' }, { value: 'hex', label: 'Hexagon' }, { value: 'hept', label: 'Seven blades' }], 'round'),
      P.range('count', 'Lights', 40, 400, 160, 10),
      P.range('size', 'Size', 0.4, 2, 1),
      P.range('glow', 'Glow', 0.3, 1.5, 0.9),
      P.toggle('sparkle', 'Sparkles', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = BOKEH[rng.or(p.look, rng.pick(Object.keys(BOKEH)), p.look)];
      const bg = lk.bg.map(hex), cols = lk.cols.map(hex);
      const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
      g.addColorStop(0, C.rgba(bg[0])); g.addColorStop(1, C.rgba(bg[1]));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // a soft colour haze
      for (let i = 0; i < 4; i++) {
        const x = rng.random() * w, y = rng.random() * h, r = u * rng.range(0.4, 0.9);
        const hg = ctx.createRadialGradient(x, y, 0, x, y, r);
        hg.addColorStop(0, C.rgba(rng.pick(cols), 0.12 * p.glow)); hg.addColorStop(1, C.rgba(cols[0], 0));
        ctx.fillStyle = hg; ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = 'lighter';
      // lights gather along a gentle diagonal band, like a street out of focus
      const bandA = rng.range(-0.5, 0.5), bandY = rng.range(0.35, 0.65);
      const layers = [{ n: 0.55, r: [0.008, 0.025], a: 0.35 }, { n: 0.3, r: [0.025, 0.06], a: 0.28 }, { n: 0.15, r: [0.06, 0.14], a: 0.16 }];
      for (const L of layers) {
        const n = Math.round(p.count * L.n * Math.sqrt(t.aspect));
        for (let i = 0; i < n; i++) {
          const x = rng.random() * w;
          const yc = h * bandY + (x - w / 2) * Math.tan(bandA) + noise.n2(x / u * 1.5, 3.3) * u * 0.15;
          const y = rng.chance(0.75) ? yc + rng.gauss(0, u * 0.18) : rng.random() * h;
          const r = u * rng.range(L.r[0], L.r[1]) * p.size;
          const col = rng.pick(cols), a0 = L.a * p.glow * rng.range(0.5, 1.2), rot = rng.range(0, 1) * 0.1 + 0.3;
          const breathe = t.time ? 0.8 + 0.2 * Math.sin(t.time * (0.6 + (i % 5) * 0.15) + i) : 1;
          bokehDisc(ctx, x + Math.sin(t.time * 0.15 + i) * u * 0.02, y + Math.cos(t.time * 0.12 + i * 1.3) * u * 0.015, r, col, a0 * breathe, p.shape, rot);
        }
        await t.job.yield();
      }
      if (p.sparkle) {
        for (let i = 0; i < 40; i++) {
          const x = rng.random() * w, y = rng.random() * h, s = u * rng.range(0.002, 0.006);
          const c = rng.pick(cols);
          const sg = ctx.createRadialGradient(x, y, 0, x, y, s * 4);
          sg.addColorStop(0, C.rgba([255, 255, 255], 0.9)); sg.addColorStop(0.2, C.rgba(c, 0.5)); sg.addColorStop(1, C.rgba(c, 0));
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, s * 4, 0, TAU); ctx.fill();
          ctx.strokeStyle = C.rgba(c, 0.5); ctx.lineWidth = Math.max(0.5, s * 0.3);
          ctx.beginPath(); ctx.moveTo(x - s * 6, y); ctx.lineTo(x + s * 6, y); ctx.moveTo(x, y - s * 6); ctx.lineTo(x, y + s * 6); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  });

  /* ============================ CHERRY BLOSSOM ============================ */
  const BLOSSOM = {
    'Sakura': { sky: ['#fdf3f1', '#f6d7dc', '#e9eef5'], petal: '#f7b7c8', center: '#c2185b', bark: '#2b1d1f', sun: null },
    'Dusk': { sky: ['#2c2548', '#8c5a8c', '#f2a48c'], petal: '#ffc2d4', center: '#a3154f', bark: '#140c14', sun: '#ffe0c4' },
    'White plum': { sky: ['#eef2f5', '#dfe7ee', '#f7f4ee'], petal: '#fbfbf8', center: '#d4a017', bark: '#22201e', sun: null },
    'Moonlit': { sky: ['#060a1c', '#16224a', '#2c3c6e'], petal: '#ffd6e6', center: '#c2185b', bark: '#05060c', sun: '#f6f1df' },
    'Peach': { sky: ['#fff4e6', '#ffd9c2', '#fbe3e8'], petal: '#ff9e8a', center: '#b23a48', bark: '#3a2418', sun: '#fff1d6' },
  };
  function flower(ctx, x, y, r, rot, petal, center, squash, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, squash);
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.rotate((i / 5) * TAU);
      const g = ctx.createLinearGradient(0, 0, 0, -r);
      g.addColorStop(0, C.rgba(C.lerp(petal, center, 0.35), alpha)); g.addColorStop(1, C.rgba(C.lerp(petal, [255, 255, 255], 0.35), alpha));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.55, -r * 0.25, r * 0.5, -r * 0.95, r * 0.12, -r);
      ctx.lineTo(0, -r * 0.88); // the little notch
      ctx.lineTo(-r * 0.12, -r);
      ctx.bezierCurveTo(-r * 0.5, -r * 0.95, -r * 0.55, -r * 0.25, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = C.rgba(center, alpha);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.rgba(center, alpha * 0.8); ctx.lineWidth = r * 0.04;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42); ctx.stroke(); }
    ctx.restore();
  }
  A.register({
    animated: true,
    id: 'blossom', name: 'Cherry Blossom', category: 'Art', blurb: 'A flowering branch in spring light',
    fx: { grain: 0.15, vignette: 0.1 },
    params: [
      P.select('look', 'Colors', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(BLOSSOM).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('flowers', 'Flowers', 0.3, 2, 1),
      P.range('size', 'Flower size', 0.5, 2, 1),
      P.range('reach', 'Branch reach', 0.5, 1.4, 1),
      P.range('petals', 'Falling petals', 0, 2, 1),
      P.toggle('depth', 'Soft background', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = BLOSSOM[rng.or(p.look, rng.pick(Object.keys(BLOSSOM)), p.look)];
      const sky = lk.sky.map(hex), petal = hex(lk.petal), center = hex(lk.center), bark = hex(lk.bark);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h, [[0, C.rgba(sky[0])], [0.6, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, h);
      if (lk.sun) {
        const sx = w * rng.range(0.55, 0.85), sy = h * rng.range(0.2, 0.4), sr = u * rng.range(0.08, 0.13);
        const sg = ctx.createRadialGradient(sx, sy, sr * 0.8, sx, sy, sr * 4);
        sg.addColorStop(0, C.rgba(hex(lk.sun), 0.35)); sg.addColorStop(1, C.rgba(hex(lk.sun), 0));
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = C.rgba(hex(lk.sun), 0.95); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      }
      // blurred blossoms far behind
      if (p.depth) {
        for (let i = 0; i < 26; i++) {
          const x = rng.random() * w, y = rng.random() * h, r = u * rng.range(0.03, 0.09);
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, C.rgba(petal, 0.28)); g.addColorStop(1, C.rgba(petal, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        }
      }
      // grow the branch from an edge
      const fromLeft = rng.chance(0.5);
      const tips = [];
      const segs = [];
      function grow(x, y, ang, len, wid, depth) {
        let cx = x, cy = y, a = ang;
        const steps = 6;
        const pts = [[cx, cy, wid]];
        for (let s = 0; s < steps; s++) {
          a += rng.range(-0.28, 0.28);
          a += (Math.PI / 2 - a) * 0.02; // a little droop
          const l = len / steps;
          cx += Math.cos(a) * l; cy += Math.sin(a) * l;
          pts.push([cx, cy, wid * (1 - (s + 1) / steps * 0.45)]);
        }
        segs.push(pts);
        if (depth <= 0 || len < u * 0.03) { tips.push([cx, cy]); return; }
        const kids = rng.int(2, 3);
        for (let k = 0; k < kids; k++) {
          const na = a + rng.range(0.25, 0.75) * (k % 2 ? 1 : -1) + rng.range(-0.15, 0.15);
          grow(cx, cy, na, len * rng.range(0.55, 0.75), wid * 0.6, depth - 1);
        }
        // small twigs along the way get flowers too
        for (let s = 2; s < pts.length - 1; s += 2) if (rng.chance(0.5)) tips.push([pts[s][0], pts[s][1]]);
      }
      const sx = fromLeft ? -u * 0.05 : w + u * 0.05, sy = h * rng.range(0.1, 0.45);
      const ang = fromLeft ? rng.range(-0.25, 0.35) : Math.PI - rng.range(-0.25, 0.35);
      grow(sx, sy, ang, u * 0.55 * p.reach * Math.max(1, t.aspect * 0.7), u * 0.045, 4);
      if (rng.chance(0.6)) grow(sx, sy + u * rng.range(0.15, 0.35), ang + (fromLeft ? 0.35 : -0.35), u * 0.35 * p.reach, u * 0.028, 3);
      // draw bark: tapered polygons along each segment
      ctx.fillStyle = C.rgba(bark);
      for (const pts of segs) {
        ctx.beginPath();
        const left = [], right = [];
        for (let i = 0; i < pts.length; i++) {
          const [x, y, wd] = pts[i];
          const [nx, ny] = i < pts.length - 1 ? [pts[i + 1][0] - x, pts[i + 1][1] - y] : [x - pts[i - 1][0], y - pts[i - 1][1]];
          const l = Math.hypot(nx, ny) || 1;
          left.push([x - (ny / l) * wd / 2, y + (nx / l) * wd / 2]); right.push([x + (ny / l) * wd / 2, y - (nx / l) * wd / 2]);
        }
        left.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
        ctx.closePath(); ctx.fill();
        // joint caps
        for (const [x, y, wd] of pts) { ctx.beginPath(); ctx.arc(x, y, wd / 2, 0, TAU); ctx.fill(); }
      }
      // flower clusters
      const fr = u * 0.018 * p.size;
      for (const [x, y] of tips) {
        const n = Math.round(rng.int(3, 8) * p.flowers);
        for (let i = 0; i < n; i++) {
          const fx = x + rng.gauss(0, fr * 1.6), fy = y + rng.gauss(0, fr * 1.6);
          if (rng.chance(0.18)) { // bud
            ctx.fillStyle = C.rgba(C.lerp(petal, center, 0.4)); ctx.beginPath(); ctx.ellipse(fx, fy, fr * 0.28, fr * 0.4, rng.range(0, TAU), 0, TAU); ctx.fill();
          } else flower(ctx, fx, fy, fr * rng.range(0.7, 1.25), rng.range(0, TAU), petal, center, rng.range(0.55, 1), 0.96);
        }
      }
      // falling petals
      const np = Math.round(60 * p.petals * t.aspect);
      for (let i = 0; i < np; i++) {
        const x0 = rng.random() * w, y0 = rng.random() * h, r = fr * rng.range(0.25, 0.5);
        const rot0 = rng.range(0, TAU), sq = rng.range(0.3, 0.8);
        const tt = t.time, sp = 0.6 + (i % 5) * 0.12;
        const y = ((y0 + tt * h * 0.05 * sp) % (h * 1.1)) - h * 0.05, x = x0 + tt * u * 0.03 * sp + Math.sin(tt * 1.3 + i) * u * 0.01 * (tt ? 1 : 0);
        ctx.save(); ctx.translate(((x % w) + w) % w, y); ctx.rotate(rot0 + tt * sp); ctx.scale(1, tt ? 0.3 + 0.5 * Math.abs(Math.sin(tt * sp + i)) : sq);
        ctx.fillStyle = C.rgba(petal, rng.range(0.5, 0.9));
        ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r, 0, 0, r); ctx.quadraticCurveTo(-r, 0, 0, -r); ctx.fill();
        ctx.restore();
      }
      A.draw.paper(ctx, t, 0.35);
    },
  });

  /* ============================ CITY LIGHTS ============================ */
  const CITY = {
    'Night': { sky: ['#02040c', '#0b1430', '#26305a'], glow: '#ff9a4a', win: ['#ffd27a', '#ffe9b8', '#fff4dc', '#9fd0ff'], body: '#05070f' },
    'Dusk': { sky: ['#1a1f4a', '#7a4a7a', '#ff9a6a'], glow: '#ffb070', win: ['#ffd27a', '#ffe9b8', '#fff4dc'], body: '#141428' },
    'Neon': { sky: ['#05010d', '#1a0533', '#4a0f5a'], glow: '#ff2bd6', win: ['#ff2bd6', '#00f0ff', '#8a5cff', '#ffe066'], body: '#07020f' },
    'Blue hour': { sky: ['#0a1a3a', '#1f3f7a', '#5a7ab8'], glow: '#ffcf8a', win: ['#ffd27a', '#ffe9b8', '#ffffff'], body: '#0b1328' },
    'Snow': { sky: ['#1a2233', '#3a4a66', '#8a98b0'], glow: '#ffd9a8', win: ['#ffd27a', '#ffe9b8'], body: '#141a28' },
  };
  A.register({
    id: 'city', name: 'City Lights', category: 'Art', blurb: 'A glowing skyline over the river',
    fx: { grain: 0.18, vignette: 0.3 },
    params: [
      P.select('look', 'Time', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(CITY).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('density', 'Buildings', 0.4, 1.6, 1),
      P.range('height', 'Skyscrapers', 0.4, 1.6, 1),
      P.range('lights', 'Window lights', 0.1, 1, 0.55),
      P.toggle('river', 'River', true),
      P.toggle('moon', 'Moon', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const lk = CITY[rng.or(p.look, rng.pick(Object.keys(CITY)), p.look)];
      const sky = lk.sky.map(hex), glow = hex(lk.glow), wins = lk.win.map(hex), body = hex(lk.body);
      const ground = p.river ? h * rng.range(0.62, 0.7) : h * 0.92;
      ctx.fillStyle = A.draw.vgrad(ctx, 0, ground, [[0, C.rgba(sky[0])], [0.65, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, ground);
      for (let i = 0; i < 400 * t.aspect; i++) {
        const x = rng.random() * w, y = Math.pow(rng.random(), 1.8) * ground * 0.7;
        ctx.fillStyle = `rgba(255,255,255,${rng.range(0.15, 0.8)})`; ctx.beginPath(); ctx.arc(x, y, u * 0.0008 * (0.5 + Math.pow(rng.random(), 5) * 2.5), 0, TAU); ctx.fill();
      }
      if (p.moon) {
        const mx = w * rng.range(0.15, 0.85), my = ground * rng.range(0.15, 0.35), mr = u * rng.range(0.03, 0.05);
        const mg = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 6); mg.addColorStop(0, 'rgba(255,248,230,0.25)'); mg.addColorStop(1, 'rgba(255,248,230,0)');
        ctx.fillStyle = mg; ctx.fillRect(0, 0, w, ground); ctx.fillStyle = '#fbf6e8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      }
      // light pollution glow over the city
      const lg = ctx.createLinearGradient(0, ground - u * 0.5, 0, ground);
      lg.addColorStop(0, C.rgba(glow, 0)); lg.addColorStop(1, C.rgba(glow, 0.35));
      ctx.fillStyle = lg; ctx.fillRect(0, ground - u * 0.5, w, u * 0.5);
      const layers = 3;
      for (let L = 0; L < layers; L++) {
        const k = L / (layers - 1);
        const col = C.lerp(C.lerp(sky[2], body, 0.55), body, k);
        const scale = 0.55 + k * 0.45;
        let x = -rng.range(0, u * 0.05);
        while (x < w) {
          const bw = u * rng.range(0.03, 0.09) * scale;
          const tall = rng.chance(0.12 * p.height) ? rng.range(0.35, 0.6) : rng.range(0.08, 0.28);
          const bh = u * tall * scale * p.height * (0.7 + 0.5 * (1 - Math.abs(x / w - 0.5) * 1.6));
          const top = ground - bh;
          ctx.fillStyle = C.rgba(col);
          ctx.fillRect(x, top, bw, bh + 1);
          // roof details
          const roof = rng.random();
          if (roof < 0.25) { ctx.fillRect(x + bw * 0.2, top - bh * 0.06, bw * 0.6, bh * 0.06 + 1); ctx.fillRect(x + bw * 0.35, top - bh * 0.1, bw * 0.3, bh * 0.05); }
          else if (roof < 0.4) { ctx.fillRect(x + bw * 0.48, top - bh * 0.18, Math.max(1, bw * 0.04), bh * 0.18); ctx.fillStyle = 'rgba(255,60,60,0.9)'; ctx.beginPath(); ctx.arc(x + bw * 0.5, top - bh * 0.18, Math.max(1, u * 0.0015), 0, TAU); ctx.fill(); }
          else if (roof < 0.5) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + bw / 2, top - bw * 0.5); ctx.lineTo(x + bw, top); ctx.fill(); }
          // windows
          const ww = Math.max(1, bw * 0.08), wh = Math.max(1, ww * 1.4);
          const gx = ww * 2.2, gy = wh * 2;
          const litP = p.lights * (0.5 + k * 0.5) * rng.range(0.5, 1.3);
          const wcol = rng.pick(wins);
          for (let yy = top + gy; yy < ground - gy * 0.5; yy += gy) {
            for (let xx = x + gx * 0.6; xx < x + bw - ww; xx += gx) {
              if (!rng.chance(litP)) continue;
              ctx.fillStyle = C.rgba(rng.chance(0.85) ? wcol : rng.pick(wins), rng.range(0.55, 1) * (0.5 + 0.5 * k));
              ctx.fillRect(xx, yy, ww, wh);
            }
          }
          x += bw + u * rng.range(0, 0.012) * scale / p.density;
        }
        // haze between layers
        if (L < layers - 1) {
          const hz = ctx.createLinearGradient(0, ground - u * 0.25, 0, ground);
          hz.addColorStop(0, C.rgba(glow, 0)); hz.addColorStop(1, C.rgba(C.lerp(glow, sky[2], 0.5), 0.18));
          ctx.fillStyle = hz; ctx.fillRect(0, ground - u * 0.25, w, u * 0.25);
        }
        await t.job.yield();
      }
      if (p.river) {
        const rh = h - ground;
        ctx.save(); ctx.translate(0, ground * 2); ctx.scale(1, -1);
        ctx.globalAlpha = 0.55;
        ctx.drawImage(ctx.canvas, 0, ground - rh, w, rh, 0, ground - rh, w, rh);
        ctx.restore();
        const wg = ctx.createLinearGradient(0, ground, 0, h);
        wg.addColorStop(0, C.rgba(body, 0.25)); wg.addColorStop(1, C.rgba(body, 0.85));
        ctx.fillStyle = wg; ctx.fillRect(0, ground, w, rh);
        // shimmering streaks of reflected light
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 260 * t.aspect; i++) {
          const x = rng.random() * w, y = ground + Math.pow(rng.random(), 1.4) * rh;
          ctx.fillStyle = C.rgba(rng.pick(wins.concat([glow])), rng.range(0.05, 0.3));
          ctx.fillRect(x, y, u * rng.range(0.004, 0.03), Math.max(1, u * 0.0015));
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = C.rgba(C.lerp(glow, [255, 255, 255], 0.4), 0.35); ctx.fillRect(0, ground, w, Math.max(1, u * 0.0015));
      } else { ctx.fillStyle = C.rgba(body); ctx.fillRect(0, ground, w, h - ground); }
    },
  });

  /* ============================ ROLLING HILLS ============================ */
  const HILLS = {
    'Spring': { sky: ['#8ec5ea', '#d7ecf7', '#fff8e8'], hills: ['#a7c957', '#6a994e', '#86b649', '#3f7d3a', '#2d5a27'], tree: '#1f3d1d', rows: '#5c8a3a', flower: '#ff5d5d', road: '#e9dcc0' },
    'Summer gold': { sky: ['#5fa8e0', '#bfe0f5', '#fff3d6'], hills: ['#e9c46a', '#d4a24c', '#b5893b', '#8a9a3a', '#5a6e2a'], tree: '#2f3d1a', rows: '#c48a2a', flower: '#ff3b3b', road: '#f1e4c8' },
    'Lavender': { sky: ['#9bb8e8', '#dbe4f7', '#fdf0e8'], hills: ['#b7a6dd', '#8e7cc3', '#9aa65a', '#6e5aa8', '#4a3a7a'], tree: '#24331c', rows: '#6a4fa8', flower: '#f7f0ff', road: '#efe2cc' },
    'Autumn': { sky: ['#e8b88a', '#f5d9b8', '#fff3e0'], hills: ['#d9894a', '#b8642e', '#c99a3a', '#8a4a22', '#5a2e16'], tree: '#3a1e10', rows: '#9a5a2a', flower: '#ffd23f', road: '#f0dcc0' },
    'Sunset': { sky: ['#3a2a6a', '#e0708a', '#ffcf8a'], hills: ['#c26a7a', '#8a4a7a', '#6a3a6a', '#4a2a5a', '#2a1a3a'], tree: '#1a0f22', rows: '#5a2a5a', flower: '#ffd6a8', road: '#f0c8a8' },
  };
  A.register({
    id: 'hills', name: 'Rolling Hills', category: 'Nature', blurb: 'Fields, cypress trees and a winding road',
    fx: { grain: 0.18, vignette: 0.15 },
    params: [
      P.select('look', 'Season', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(HILLS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('hills', 'Hills', 3, 7, 5, 1),
      P.range('trees', 'Trees', 0, 1.5, 0.8),
      P.range('rows', 'Field rows', 0, 1, 0.7),
      P.toggle('road', 'Winding road', true),
      P.toggle('flowers', 'Flowers', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const lk = HILLS[rng.or(p.look, rng.pick(Object.keys(HILLS)), p.look)];
      const sky = lk.sky.map(hex), hl = lk.hills.map(hex);
      ctx.fillStyle = A.draw.vgrad(ctx, 0, h * 0.6, [[0, C.rgba(sky[0])], [0.6, C.rgba(sky[1])], [1, C.rgba(sky[2])]]);
      ctx.fillRect(0, 0, w, h);
      // sun
      const sx = w * rng.range(0.2, 0.8), sy = h * rng.range(0.12, 0.3), sr = u * 0.05;
      const sg = ctx.createRadialGradient(sx, sy, sr, sx, sy, sr * 8); sg.addColorStop(0, 'rgba(255,250,230,0.5)'); sg.addColorStop(1, 'rgba(255,250,230,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(255,252,240,0.95)'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      // puffy clouds: overlapping shaded puffs with a flat base
      const cloudShade = C.lerp(sky[1], [120, 120, 150], 0.25);
      for (let c = 0; c < rng.int(3, 6); c++) {
        const cx = rng.random() * w, cy = h * rng.range(0.1, 0.32), cs = u * rng.range(0.035, 0.07);
        const puffs = [];
        const np = rng.int(5, 9);
        for (let i = 0; i < np; i++) { const k = i / (np - 1); puffs.push([cx + (k - 0.5) * cs * np * 0.75, cy - Math.sin(k * Math.PI) * cs * rng.range(0.4, 0.9), cs * rng.range(0.55, 1.05) * (0.6 + Math.sin(k * Math.PI) * 0.5)]); }
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, w, cy + cs * 0.25); ctx.clip();
        for (const [x, y, r] of puffs) {
          const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
          g.addColorStop(0, 'rgba(255,255,255,0.98)'); g.addColorStop(0.7, 'rgba(255,255,255,0.95)'); g.addColorStop(1, C.rgba(C.lerp(cloudShade, [255, 255, 255], 0.5), 0.95));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      const n = p.hills;
      const off = rng.range(0, 99);
      const ridges = [];
      for (let L = 0; L < n; L++) {
        const k = L / (n - 1);
        const base = h * (0.45 + 0.5 * Math.pow(k, 0.85));
        const amp = u * (0.06 + 0.06 * k);
        const pts = [];
        for (let i = 0; i <= 160; i++) {
          const x = (i / 160) * w;
          pts.push([x, base - amp * (0.5 + 0.6 * noise.fbm2((x / u) * (0.9 - k * 0.3) + off + L * 4.7, L, 2))]);
        }
        ridges.push(pts);
        const col = C.lerp(C.lerp(hl[L % hl.length], sky[2], 0.45 * (1 - k)), hl[L % hl.length], k);
        const g = ctx.createLinearGradient(0, base - amp, 0, base + u * 0.25);
        g.addColorStop(0, C.rgba(C.lerp(col, [255, 255, 240], 0.15))); g.addColorStop(1, C.rgba(C.mul(col, 0.8)));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, h); pts.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        // a rim of light along the ridge
        ctx.strokeStyle = C.rgba(C.lerp(col, [255, 250, 230], 0.55), 0.45);
        ctx.lineWidth = Math.max(1, u * 0.0022);
        ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
        // crop rows that follow the hill's curve
        if (p.rows > 0 && k > 0.2 && rng.chance(0.75)) {
          ctx.save(); ctx.beginPath(); ctx.moveTo(0, h); pts.forEach((q) => ctx.lineTo(q[0], q[1])); ctx.lineTo(w, h); ctx.closePath(); ctx.clip();
          ctx.strokeStyle = C.rgba(C.mul(C.lerp(hex(lk.rows), col, 0.3), 1), 0.35 * p.rows);
          ctx.lineWidth = Math.max(1, u * 0.003 * (0.5 + k));
          const gap = u * 0.012 * (0.5 + k * 1.5);
          for (let r = 1; r < 40; r++) {
            ctx.beginPath();
            pts.forEach((q, i) => { const y = q[1] + r * gap * (1 + r * 0.04); i ? ctx.lineTo(q[0], y) : ctx.moveTo(q[0], y); });
            ctx.stroke();
          }
          ctx.restore();
        }
        // trees on the ridge: cypress and round trees with soft shadows
        if (p.trees > 0 && k > 0.15) {
          const cnt = Math.round(rng.int(2, 10) * p.trees * t.aspect * (0.4 + k));
          for (let i = 0; i < cnt; i++) {
            const idx = rng.int(5, 155);
            const [x, y] = pts[idx];
            const s = u * 0.06 * (0.35 + k * 0.9);
            const tc = C.lerp(hex(lk.tree), col, 0.35 * (1 - k));
            // a soft shadow cast away from the sun
            const dir = x < sx ? -1 : 1;
            ctx.fillStyle = C.rgba(C.mul(col, 0.55), 0.35);
            ctx.beginPath(); ctx.ellipse(x + dir * s * 0.7, y + s * 0.05, s * 0.8, s * 0.12, 0, 0, TAU); ctx.fill();
            ctx.fillStyle = C.rgba(tc);
            if (rng.chance(0.55)) { ctx.beginPath(); ctx.ellipse(x, y - s * 1.3, s * 0.28, s * 1.4, 0, 0, TAU); ctx.fill(); }
            else { ctx.beginPath(); ctx.arc(x, y - s * 0.7, s * 0.55, 0, TAU); ctx.fill(); ctx.fillRect(x - s * 0.06, y - s * 0.4, s * 0.12, s * 0.45); }
          }
        }
        // haze between layers
        if (L < n - 1) {
          const hz = ctx.createLinearGradient(0, base - amp, 0, base + u * 0.1);
          hz.addColorStop(0, C.rgba(sky[2], 0)); hz.addColorStop(1, C.rgba(sky[2], 0.22 * (1 - k)));
          ctx.fillStyle = hz; ctx.fillRect(0, base - amp, w, h);
        }
        await t.job.yield();
      }
      // a winding road on the nearest hills
      if (p.road) {
        const last = ridges[n - 1];
        ctx.strokeStyle = C.rgba(hex(lk.road), 0.9);
        ctx.lineCap = 'round';
        const startX = w * rng.range(0.3, 0.7);
        let x = startX, y = h + u * 0.02;
        const pts = [];
        const endIdx = Math.round((rng.range(0.2, 0.8)) * 160);
        const target = ridges[Math.max(1, n - 3)][endIdx];
        for (let i = 0; i <= 40; i++) {
          const k = i / 40;
          pts.push([x + Math.sin(k * 7 + off) * u * 0.12 * (1 - k) + (target[0] - x) * k, y + (target[1] + u * 0.01 - y) * Math.pow(k, 0.8)]);
        }
        for (let i = 1; i < pts.length; i++) {
          const k = i / pts.length;
          ctx.lineWidth = u * 0.03 * (1 - k * 0.9);
          ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
        }
        void last;
      }
      if (p.flowers) {
        for (let i = 0; i < 500 * t.aspect; i++) {
          const x = rng.random() * w, y = h - Math.pow(rng.random(), 2) * h * 0.18;
          const s = u * 0.004 * (0.4 + (y / h - 0.8) * 5);
          ctx.fillStyle = C.rgba(hex(lk.flower), rng.range(0.6, 1)); ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, s), 0, TAU); ctx.fill();
        }
      }
      A.draw.paper(ctx, t, 0.4);
    },
  });
})();

/* ============================ RAINY WINDOW ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P;
  const RAIN_FS = `
uniform sampler2D uSharp, uBlur;
uniform float uDensity, uFog, uSize, uTrails;
uniform vec3 uFogCol;
// one layer of static droplets: xy = position inside the drop (-1..1), z = coverage, w = drop radius
vec4 dropLayer(vec2 uv, float cell, float seed, float chance){
  vec2 g = uv / cell;
  vec2 id = floor(g);
  vec4 best = vec4(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 c = id + vec2(x, y);
    vec3 h = hash32(c + seed * 31.7);
    if (h.z > chance) continue;
    vec2 ctr = (c + 0.2 + 0.6 * h.xy) * cell;
    float r = cell * mix(0.08, 0.38, pow(hash12(c * 1.37 + seed), 2.)) * uSize;
    vec2 d = (uv - ctr) / r;
    d.y *= 0.92 + 0.1 * h.x;
    float l = length(d);
    if (l < 1.) {
      float m = smoothstep(1., 1. - min(0.5, 2.5 / (r * uRes.y)), l);
      if (m > best.z) best = vec4(d, m, r);
    }
  }
  return best;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec2 tc = fc / uRes;
  // running drops leave clear trails down the glass
  float trail = 0.;
  vec4 run = vec4(0.);
  float cols = 14.;
  float cx = uv.x * cols;
  float ci = floor(cx);
  float ch = hash12(vec2(ci, uSeed.x * 50.));
  if (ch < uTrails) {
    float wob = sin(uv.y * 18. + ch * 40.) * 0.08 + gnoise(vec2(uv.y * 6., ci)) * 0.12;
    float xx = fract(cx) - 0.5 - wob;
    float dropY = fract(hash12(vec2(ci, 7.3 + uSeed.y * 9.)) - uTime * (0.04 + 0.06 * ch)) * 1.3 - 0.65;
    float tw = 0.1 + 0.08 * ch;
    trail = smoothstep(tw, tw * 0.4, abs(xx)) * step(dropY, uv.y) * smoothstep(dropY + 0.9, dropY, uv.y);
    float R = 0.018 * uSize * (0.8 + 0.6 * ch);
    vec2 dd = vec2(xx / cols, (uv.y - dropY) * 0.8) / R;
    float l = length(dd);
    if (l < 1.) run = vec4(dd, smoothstep(1., 0.85, l), R);
  }
  vec4 big = dropLayer(uv, 0.07, 1. + uSeed.z, 0.35 * uDensity);
  vec4 small = dropLayer(uv, 0.022, 2. + uSeed.w, 0.75 * uDensity);
  vec4 tiny = dropLayer(uv, 0.009, 3. + uSeed.x, 0.6 * uDensity);
  small.z *= 1. - trail * 0.85; tiny.z *= 1. - trail;
  vec4 drop = run.z > 0. ? run : (big.z > 0. ? big : (small.z > 0. ? small : tiny));
  // misted glass outside the drops, clearer in the trails
  vec3 bg = texture(uBlur, tc).rgb;
  float fog = uFog * (1. - trail * 0.7);
  bg = mix(bg, uFogCol + bg * 0.6, fog * 0.35);
  vec3 col = bg;
  if (drop.z > 0.) {
    vec2 d = drop.xy;
    float l = length(d);
    // a drop is a tiny lens: it shows a wider, upside-down view of the scene
    vec2 off = -d * (0.035 + drop.w * 2.5) * vec2(uRes.y / uRes.x, 1.);
    off.y -= 0.02 * drop.w * 20.;
    vec3 inside = texture(uSharp, clamp(tc + off, 0.001, 0.999)).rgb * 1.12 + 0.015;
    float rim = smoothstep(0.55, 1., l);
    inside *= 1. - rim * 0.55;
    // light gathers at the lower edge; a small glint near the top
    inside += bg * smoothstep(0.6, 0.95, l) * smoothstep(0.2, -0.6, d.y) * 0.6;
    float glint = smoothstep(0.22, 0.05, length(d - vec2(-0.32, 0.42)));
    inside += vec3(glint) * 0.35;
    col = mix(col, inside, drop.z);
  }
  fragColor = vec4(col + dither(fc), 1.);
}`;
  function blurCopy(src, k) {
    let cur = src;
    const steps = [];
    let w = src.width, h = src.height;
    while (w > src.width / k) { w = Math.max(4, Math.round(w / 2)); h = Math.max(4, Math.round(h / 2)); steps.push([w, h]); }
    for (const [sw, sh] of steps) { const c = document.createElement('canvas'); c.width = sw; c.height = sh; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, sw, sh); cur = c; }
    const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
    const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high';
    // come back up in two stages for a smoother blur
    const mid = document.createElement('canvas'); mid.width = Math.max(4, Math.round(src.width / (k / 4))); mid.height = Math.max(4, Math.round(src.height / (k / 4)));
    mid.getContext('2d').drawImage(cur, 0, 0, mid.width, mid.height);
    ox.drawImage(mid, 0, 0, out.width, out.height);
    return out;
  }
  A.register({
    animated: true,
    id: 'rain', name: 'Rainy Window', category: 'Abstract', blurb: 'Raindrops on glass over glowing lights',
    fx: { grain: 0.12, vignette: 0.3, glow: 0.35 },
    params: [
      P.select('scene', 'Behind the glass', [{ value: 'auto', label: 'Surprise me' }, { value: 'city', label: 'City lights' }, { value: 'bokeh', label: 'Bokeh' }, { value: 'layers', label: 'Mountains' }, { value: 'forest', label: 'Forest' }, { value: 'ocean', label: 'Sea' }], 'auto'),
      P.range('density', 'Raindrops', 0.2, 1.4, 0.85),
      P.range('size', 'Drop size', 0.5, 1.8, 1),
      P.range('fog', 'Mist', 0, 1.5, 0.7),
      P.range('trails', 'Trails', 0, 0.8, 0.35),
      P.range('blur', 'Blur', 6, 40, 18, 1),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const scene = rng.or(p.scene, rng.weighted([['city', 5], ['bokeh', 4], ['layers', 0.6], ['forest', 0.4], ['ocean', 0.6]]), p.scene);
      // lights behind wet glass bloom: render the scene with extra glow so it survives the blur
      const behindFx = scene === 'city' || scene === 'bokeh' ? { glow: 0.9, bright: 0.25, sat: 0.2 } : { glow: 0.3 };
      const sharp = await A.render({ gen: A.byId(scene), seed: t.seed + '-behind', params: {}, fx: behindFx, w: t.w, h: t.h, isCancelled: t.job.cancelled });
      if (!sharp) return;
      const blur = blurCopy(sharp, p.blur * (t.u / 900) + 4);
      const fogCol = scene === 'city' || scene === 'bokeh' ? [0.16, 0.18, 0.24] : [0.75, 0.78, 0.82];
      await t.shade(RAIN_FS, { uSharp: sharp, uBlur: blur, uDensity: p.density, uFog: p.fog, uSize: p.size, uTrails: p.trails, uFogCol: fogCol });
    },
  });
})();

/* ============================ UNDERWATER ============================ */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const f = (hex) => C.f(C.hex(hex));
  const SEA_FS = `
uniform vec3 uDeep, uShallow, uSand, uLight;
uniform float uRays, uCaustics, uDepth, uMotes, uSurf;
float caustic(vec2 p){
  // bright web where two cells meet: classic caustic look from a Voronoi pattern, layered
  float acc = 0.;
  for (int k = 0; k < 2; k++){
    vec2 q = p * (1. + float(k) * 0.7) + float(k) * 3.7;
    q += 0.3 * vec2(gnoise(q * 0.7 + 1.3), gnoise(q * 0.7 + 7.1));
    vec2 i = floor(q), fr = fract(q);
    float d1 = 9., d2 = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 g = vec2(x, y);
      vec2 o = hash22(i + g + uSeed.xy * 11.);
      float d = length(g + o - fr);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    acc += pow(smoothstep(0.35, 0.0, d2 - d1), 2.) * (k == 0 ? 1. : 0.5);
  }
  return acc;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  float y01 = fc.y / uRes.y;
  // water column colour: brighter toward the surface
  vec3 col = mix(uDeep, uShallow, pow(clamp(y01 * 1.05, 0., 1.), 1.6));
  // the surface seen from below: rippled underside of waves in perspective, bright near the sun
  float surfY = 0.8;
  float lx = uLight.x * 0.35;
  if (y01 > surfY) {
    float yy = y01 - surfY;
    float z = 0.12 / max(yy, 0.003);
    vec2 sp = vec2(uv.x * z, z) * 1.1;
    float web = caustic(sp * 0.8 + 4.4);
    float k = smoothstep(0., 0.2, yy);
    vec3 sky = mix(uShallow * 1.5, vec3(0.85, 0.97, 1.), 0.35);
    float sun = exp(-pow(uv.x - lx, 2.) * 2.5);
    col = mix(col, sky * (0.55 + 0.45 * sun), k * 0.85);
    col += vec3(0.8, 0.95, 1.) * web * k * (0.25 + 0.6 * sun);
  }
  col += mix(uShallow, vec3(1.), 0.4) * exp(-pow(uv.x - lx, 2.) * 3.) * smoothstep(0.3, 1., y01) * 0.35;
  // light shafts slanting down from the surface
  float slant = uLight.x * 0.4;
  float xr = uv.x + (1. - y01) * slant + 0.02 * sin(uTime * 0.5 + uv.y * 2.);
  float rays = 0.;
  rays += pow(max(0., fbm(vec2(xr * 6., 0.3) + uSeed.xy * 3., 4) + 0.1), 2.5) * 2.2;
  rays += pow(max(0., fbm(vec2(xr * 17., 2.1) + uSeed.yx * 3., 3) + 0.05), 3.) * 1.4;
  float rayFade = smoothstep(0.05, 0.8, y01) * (0.5 + 0.5 * exp(-abs(uv.x - lx) * 1.2));
  col += mix(uShallow, vec3(0.9, 1., 1.), 0.7) * rays * rayFade * 0.7 * uRays;
  // sandy floor in perspective at the bottom, with caustics
  float horizon = 0.32 + uDepth * 0.08;
  if (y01 < horizon) {
    float yy = horizon - y01;
    float z = 0.18 / max(yy, 0.004);
    vec2 gp = vec2(uv.x * z, z) * 1.4;
    float dune = fbm(gp * 0.4 + uSeed.zw * 4., 4);
    vec3 sand = uSand * (0.75 + 0.35 * dune);
    float cs = caustic(gp * 0.9 + vec2(0.12, 0.07) * uTime) * uCaustics;
    sand += vec3(0.9, 1., 1.) * cs * 0.55;
    float fogz = 1. - exp(-z * 0.32 * (0.6 + uDepth));
    vec3 floorCol = mix(sand * mix(uShallow, vec3(1.), 0.35), col, fogz);
    col = mix(col, floorCol, smoothstep(0., 0.01, yy));
  }
  // drifting particles
  vec3 m = starField(uv * 0.8 + uSeed.zw * 3. + vec2(0.004, 0.01) * uTime, uMotes * 0.6, 0.6, uSeed.x);
  col += m * mix(uShallow, vec3(1.), 0.5) * 0.6;
  // depth darkening toward the bottom corners
  col *= 0.75 + 0.25 * smoothstep(-0.1, 0.8, y01);
  col = 1. - exp(-col * 1.35);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  const SEAS = {
    'Tropical': { deep: '#013245', shallow: '#22c1c9', sand: '#f0dcae' },
    'Deep blue': { deep: '#01112e', shallow: '#2a78c8', sand: '#c8c2a4' },
    'Kelp green': { deep: '#02170f', shallow: '#2f8a6a', sand: '#a8a27a' },
    'Lagoon': { deep: '#02303a', shallow: '#3fd0c9', sand: '#f2e2b8' },
    'Twilight': { deep: '#06051a', shallow: '#3a4aa8', sand: '#8a86a0' },
  };
  A.register({
    animated: true,
    id: 'underwater', name: 'Underwater', category: 'Nature', blurb: 'Sun rays dancing through the sea',
    fx: { grain: 0.12, vignette: 0.35, glow: 0.25 },
    params: [
      P.select('look', 'Water', [{ value: 'auto', label: 'Surprise me' }].concat(Object.keys(SEAS).map((k) => ({ value: k, label: k }))), 'auto'),
      P.range('rays', 'Sun rays', 0, 2, 1),
      P.range('caustics', 'Caustics', 0, 1.5, 1),
      P.range('depth', 'Depth', 0, 1, 0.4),
      P.range('motes', 'Particles', 0, 2, 0.8),
      P.toggle('life', 'Fish & seaweed', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const sea = SEAS[rng.or(p.look, rng.pick(Object.keys(SEAS)), p.look)];
      await t.shade(SEA_FS, {
        uDeep: f(sea.deep), uShallow: f(sea.shallow), uSand: f(sea.sand), uLight: [rng.range(-1, 1), 1, 0],
        uRays: p.rays, uCaustics: p.caustics, uDepth: p.depth, uMotes: p.motes, uSurf: 1,
      });
      if (!p.life) return;
      const dark = C.lerp(C.hex(sea.deep), [0, 0, 0], 0.4);
      // seaweed swaying up from the floor at the edges
      const fronds = rng.int(4, 9);
      for (let i = 0; i < fronds; i++) {
        const x0 = rng.chance(0.5) ? rng.range(0, 0.22) * w : rng.range(0.78, 1) * w;
        const hgt = h * rng.range(0.25, 0.6), wd = u * rng.range(0.008, 0.02);
        ctx.fillStyle = C.rgba(C.lerp(dark, C.hex(sea.shallow), 0.15), 0.92);
        ctx.beginPath();
        const ph = rng.range(0, 6), amp = u * rng.range(0.02, 0.05);
        for (let s = 0; s <= 30; s++) { const k = s / 30; ctx.lineTo(x0 + Math.sin(k * 5 + ph) * amp * k - wd * (1 - k), h - hgt * k); }
        for (let s = 30; s >= 0; s--) { const k = s / 30; ctx.lineTo(x0 + Math.sin(k * 5 + ph) * amp * k + wd * (1 - k), h - hgt * k); }
        ctx.closePath(); ctx.fill();
      }
      // a small school of fish
      const n = rng.int(8, 22), cx = w * rng.range(0.25, 0.75), cy = h * rng.range(0.4, 0.65), dir = rng.sign();
      for (let i = 0; i < n; i++) {
        const x = cx + rng.gauss(0, u * 0.12), y = cy + rng.gauss(0, u * 0.05), s = u * rng.range(0.008, 0.016);
        const depthK = rng.range(0.3, 0.8);
        ctx.fillStyle = C.rgba(C.lerp(dark, C.hex(sea.shallow), depthK * 0.5), 0.85);
        ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
        ctx.beginPath(); ctx.ellipse(0, 0, s * 1.6, s * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-s * 1.3, 0); ctx.lineTo(-s * 2.4, -s * 0.6); ctx.lineTo(-s * 2.4, s * 0.6); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    },
  });
})();
