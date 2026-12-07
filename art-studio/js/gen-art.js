/* Aether — Art generators (drawn with the 2D canvas) */
(function () {
  'use strict';
  const A = window.Aether, P = A.P, C = A.color;
  const TAU = Math.PI * 2;

  function fillBg(ctx, t, rgb) { ctx.fillStyle = C.rgba(rgb); ctx.fillRect(0, 0, t.w, t.h); }

  /* ============================ FLOW FIELD ============================ */
  A.register({
    id: 'flow', name: 'Flow Field', category: 'Art', blurb: 'Thousands of lines riding invisible currents',
    fx: { grain: 0.12, vignette: 0 },
    params: [
      P.palette(),
      P.select('style', 'Style', [{ value: 'silk', label: 'Silk' }, { value: 'ribbons', label: 'Ribbons' }, { value: 'dots', label: 'Dots' }, { value: 'ink', label: 'Ink' }], 'silk'),
      P.range('density', 'Density', 0.2, 2, 1),
      P.range('turb', 'Turbulence', 0.2, 2.5, 1),
      P.range('scale', 'Scale', 0.3, 3, 1.2),
      P.range('length', 'Line length', 0.2, 2, 1),
      P.toggle('dark', 'Dark background', false),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const pal = A.getPalette(p.palette, rng);
      const bg = p.dark ? C.lerp(pal.inks[0], [8, 8, 12], 0.85) : pal.bg;
      fillBg(ctx, t, bg);
      if (!p.dark) A.draw.paper(ctx, t, 0.7);
      const sc = p.scale / u;
      const turb = p.turb * Math.PI * 2;
      const off = rng.range(0, 500);
      const angle = (x, y) => noise.fbm2(x * sc + off, y * sc - off, 3, 2, 0.5) * turb + noise.n2(x * sc * 0.2, y * sc * 0.2) * 0.8;
      const count = Math.round({ silk: 4500, ribbons: 700, dots: 1600, ink: 2600 }[p.style] * p.density * Math.sqrt(t.aspect));
      const steps = Math.round({ silk: 260, ribbons: 140, dots: 120, ink: 90 }[p.style] * p.length);
      const stepLen = u * 0.0022;
      const inks = pal.inks.filter((c) => Math.abs(C.lum(c) - C.lum(bg)) > 0.12);
      const colors = inks.length ? inks : pal.inks;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (let i = 0; i < count; i++) {
        let x = rng.range(-0.05, 1.05) * w, y = rng.range(-0.05, 1.05) * h;
        const col = rng.pick(colors);
        const alpha = { silk: p.dark ? 0.22 : 0.32, ribbons: 0.9, dots: 0.85, ink: 0.55 }[p.style] * rng.range(0.5, 1);
        const lw = { silk: p.dark ? 0.0009 : 0.0012, ribbons: 0.006, dots: 0.002, ink: 0.0016 }[p.style] * u * rng.range(0.6, 1.6);
        const len = Math.round(steps * rng.range(0.4, 1));
        if (p.style === 'dots') {
          ctx.fillStyle = C.rgba(col, alpha);
          for (let s = 0; s < len; s++) {
            const a = angle(x, y);
            x += Math.cos(a) * stepLen; y += Math.sin(a) * stepLen;
            if (s % 6 === 0) { ctx.beginPath(); ctx.arc(x, y, lw * (1 - s / len) + u * 0.0006, 0, TAU); ctx.fill(); }
          }
        } else {
          ctx.strokeStyle = C.rgba(col, alpha);
          ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let s = 0; s < len; s++) {
            const a = angle(x, y);
            x += Math.cos(a) * stepLen; y += Math.sin(a) * stepLen;
            ctx.lineTo(x, y);
            if (x < -w * 0.1 || x > w * 1.1 || y < -h * 0.1 || y > h * 1.1) break;
          }
          ctx.stroke();
          if (p.style === 'ribbons') { // white edge highlight for a paper-strip feel
            ctx.strokeStyle = C.rgba([255, 255, 255], 0.12); ctx.lineWidth = lw * 0.25; ctx.stroke();
          }
        }
        if (i % 200 === 0) { t.job.progress(i / count); await t.job.yield(); if (t.job.cancelled()) return; }
      }
    },
  });

  /* ============================ WATERCOLOR ============================ */
  function deform(rng, pts, depth, variance) {
    let cur = pts;
    for (let d = 0; d < depth; d++) {
      const next = [];
      for (let i = 0; i < cur.length; i++) {
        const a = cur[i], b = cur[(i + 1) % cur.length];
        const v = a[2];
        next.push(a);
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const nv = v * rng.range(0.55, 1.1);
        const cl = (g) => Math.max(-len * 0.6, Math.min(len * 0.6, g));
        next.push([mx + cl(rng.gauss(0, len * variance * v)), my + cl(rng.gauss(0, len * variance * v)), nv]);
      }
      cur = next;
    }
    return cur;
  }
  A.register({
    id: 'watercolor', name: 'Watercolor', category: 'Art', blurb: 'Soft pigment blooms on textured paper',
    fx: { grain: 0.1, vignette: 0 },
    params: [
      P.palette(),
      P.range('blobs', 'Blooms', 2, 12, 7, 1),
      P.range('size', 'Size', 0.4, 1.6, 1),
      P.range('wet', 'Wetness', 0.3, 1.5, 0.9),
      P.range('layers', 'Layers', 15, 70, 40, 1),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const pal = A.getPalette(p.palette, rng);
      const bg = C.lerp(pal.bg, [250, 247, 240], C.lum(pal.bg) < 0.5 ? 0.94 : 0.5);
      fillBg(ctx, t, bg);
      const inks = pal.inks.filter((c) => C.lum(c) < 0.92);
      const pool = inks.length ? inks : pal.inks;
      // a pale wash across the paper first, in two colours, so there is no bare corner
      const wa = rng.pick(pool), wb = rng.pick(pool);
      const wg = ctx.createLinearGradient(0, 0, w, h);
      wg.addColorStop(0, C.rgba(C.lerp(bg, wa, 0.18))); wg.addColorStop(0.55, C.rgba(bg)); wg.addColorStop(1, C.rgba(C.lerp(bg, wb, 0.2)));
      ctx.fillStyle = wg; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'multiply';
      // blooms flow along a gentle diagonal, so the picture has a shape
      const flip = rng.chance(0.5);
      for (let b = 0; b < p.blobs; b++) {
        const col = pool[b % pool.length];
        const k = p.blobs === 1 ? 0.5 : b / (p.blobs - 1);
        const along = 0.1 + 0.8 * k + rng.range(-0.08, 0.08);
        const cx = along * w, cy = (flip ? 1 - along : along) * h * 0.7 + h * 0.15 + rng.gauss(0, h * 0.12);
        const r = u * rng.range(0.14, 0.3) * p.size;
        const n = 10;
        let base = [];
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const rr = r * rng.range(0.8, 1.2); base.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * rng.range(0.7, 1.1), rng.range(0.6, 1.2)]); }
        base = deform(rng, base, 3, 0.45 * p.wet);
        for (let L = 0; L < p.layers; L++) {
          const shape = deform(rng, base, 3, 0.5 * p.wet);
          ctx.fillStyle = C.rgba(C.lerp(col, [255, 255, 255], 0.15), 0.03);
          ctx.beginPath(); ctx.moveTo(shape[0][0], shape[0][1]);
          for (const pt of shape) ctx.lineTo(pt[0], pt[1]);
          ctx.closePath(); ctx.fill();
          if (L % 8 === 0) { // pigment pooling at edges
            ctx.strokeStyle = C.rgba(C.mul(col, 0.8), 0.03); ctx.lineWidth = u * 0.0015; ctx.stroke();
          }
        }
        // splatter
        for (let s = 0; s < 25 * p.wet; s++) {
          const a = rng.range(0, TAU), d = r * rng.range(0.9, 1.8);
          ctx.fillStyle = C.rgba(col, rng.range(0.1, 0.35));
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, u * Math.pow(rng.random(), 3) * 0.006 + u * 0.0006, 0, TAU); ctx.fill();
        }
        t.job.progress(b / p.blobs); await t.job.yield(); if (t.job.cancelled()) return;
      }
      ctx.globalCompositeOperation = 'source-over';
      A.draw.paper(ctx, t, 1.2);
    },
  });

  /* ============================ INK MOUNTAINS ============================ */
  A.register({
    id: 'ink', name: 'Ink Mountains', category: 'Art', blurb: 'Ink-wash peaks drifting in mist',
    fx: { grain: 0.18, vignette: 0.1 },
    params: [
      P.select('paper', 'Paper', [{ value: 'auto', label: 'Surprise me' }, { value: 'rice', label: 'Rice paper' }, { value: 'silk', label: 'Old silk' }, { value: 'night', label: 'Night ink' }], 'auto'),
      P.range('peaks', 'Mountains', 3, 9, 6, 1),
      P.range('mist', 'Mist', 0, 1, 0.7),
      P.range('height', 'Height', 0.5, 1.5, 1),
      P.toggle('sun', 'Red sun', true),
      P.toggle('boat', 'Little boat', true),
      P.toggle('seal', 'Seal stamp', true),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const paper = rng.or(p.paper, rng.weighted([['rice', 3], ['silk', 2], ['night', 1]]), p.paper);
      const bg = { rice: [242, 236, 222], silk: [228, 210, 178], night: [24, 26, 32] }[paper];
      const inkC = paper === 'night' ? [222, 226, 232] : [24, 22, 22];
      const mode = paper === 'night' ? 'screen' : 'multiply';
      fillBg(ctx, t, bg);
      // sun
      if (p.sun) {
        const sx = w * rng.range(0.15, 0.85), sy = h * rng.range(0.15, 0.32), sr = u * rng.range(0.05, 0.09);
        ctx.fillStyle = C.rgba(paper === 'night' ? [235, 228, 200] : [196, 52, 40], 0.88);
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = mode;
      const n = p.peaks;
      for (let L = 0; L < n; L++) {
        const k = L / Math.max(1, n - 1);
        const inkA = 0.18 + 0.62 * k;
        const base = h * (0.45 + 0.45 * k);
        const cx = rng.range(-0.1, 1.1) * w;
        const width = u * rng.range(0.5, 1.1) * (1.2 - k * 0.4);
        const height = u * rng.range(0.25, 0.55) * p.height * (1.1 - k * 0.5);
        // ridge profile: a main peak with sub-peaks, noise roughened
        const N = 180, pts = [];
        const off = rng.range(0, 999);
        for (let i = 0; i <= N; i++) {
          const s = i / N;
          const x = cx - width + s * width * 2;
          const d = (x - cx) / width;
          let env = Math.max(0, 1 - Math.pow(Math.abs(d), 1.4));
          env = Math.pow(env, 1.3);
          const r = noise.fbm2(s * 6 + off, L, 5) * 0.35 + Math.abs(noise.n2(s * 22 + off, L * 3)) * 0.08;
          pts.push([x, base - height * env * (0.8 + r)]);
        }
        // body: vertical ink gradient, darkest at the ridge
        const top = Math.min(...pts.map((q) => q[1]));
        const g = ctx.createLinearGradient(0, top, 0, base + u * 0.05);
        g.addColorStop(0, C.rgba(inkC, inkA));
        g.addColorStop(0.35, C.rgba(inkC, inkA * 0.45));
        g.addColorStop(1, C.rgba(inkC, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(pts[0][0], base + u * 0.05);
        for (const q of pts) ctx.lineTo(q[0], q[1]);
        ctx.lineTo(pts[N][0], base + u * 0.05); ctx.closePath(); ctx.fill();
        // texture strokes (cun) running down from the ridge
        ctx.strokeStyle = C.rgba(inkC, inkA * 0.35);
        for (let s = 0; s < 220 * (0.5 + k); s++) {
          const i = rng.int(2, N - 2);
          const [x, y] = pts[i];
          if (y > base - u * 0.01) continue;
          const len = u * rng.range(0.01, 0.06) * (0.6 + k);
          const a = Math.PI / 2 + rng.range(-0.5, 0.5) + (i < N / 2 ? 0.35 : -0.35);
          ctx.lineWidth = u * rng.range(0.0008, 0.0025);
          ctx.beginPath(); ctx.moveTo(x, y + u * 0.002);
          ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + rng.gauss(0, len * 0.2), y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
          ctx.stroke();
        }
        // ridge line
        ctx.strokeStyle = C.rgba(inkC, inkA * 0.6); ctx.lineWidth = u * 0.0018;
        ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
        // tiny pines on nearer ridges
        if (k > 0.4) {
          ctx.fillStyle = C.rgba(inkC, Math.min(0.9, inkA * 1.1));
          for (let s = 0; s < 18; s++) {
            const [x, y] = pts[rng.int(10, N - 10)];
            const th = u * rng.range(0.008, 0.02);
            for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.ellipse(x, y - th * (j / 4), th * 0.35 * (1 - j / 5), th * 0.12, 0, 0, TAU); ctx.fill(); }
          }
        }
        // mist veil after each layer
        if (p.mist > 0) {
          ctx.globalCompositeOperation = 'source-over';
          const mg = ctx.createLinearGradient(0, base - height * 0.3, 0, base + u * 0.06);
          mg.addColorStop(0, C.rgba(bg, 0)); mg.addColorStop(1, C.rgba(bg, 0.85 * p.mist));
          ctx.fillStyle = mg; ctx.fillRect(0, base - height * 0.3, w, height * 0.3 + u * 0.06);
          ctx.fillStyle = C.rgba(bg, 0.85 * p.mist); ctx.fillRect(0, base + u * 0.06 - 1, w, h);
          ctx.globalCompositeOperation = mode;
        }
        await t.job.yield();
      }
      ctx.globalCompositeOperation = 'source-over';
      // water + boat
      if (p.boat) {
        const by = h * rng.range(0.8, 0.9), bx = w * rng.range(0.2, 0.8), bs = u * 0.04;
        ctx.fillStyle = C.rgba(inkC, 0.85);
        ctx.beginPath(); ctx.moveTo(bx - bs, by); ctx.quadraticCurveTo(bx, by + bs * 0.35, bx + bs, by - bs * 0.05); ctx.lineTo(bx - bs, by); ctx.fill();
        ctx.beginPath(); ctx.arc(bx + bs * 0.1, by - bs * 0.18, bs * 0.1, 0, TAU); ctx.fill();
        ctx.lineWidth = u * 0.0015; ctx.strokeStyle = C.rgba(inkC, 0.8);
        ctx.beginPath(); ctx.moveTo(bx + bs * 0.15, by - bs * 0.1); ctx.lineTo(bx + bs * 0.9, by - bs * 0.6); ctx.stroke();
        ctx.strokeStyle = C.rgba(inkC, 0.25);
        for (let i = 0; i < 6; i++) { const yy = by + bs * 0.25 + i * bs * 0.12; const ll = bs * (2.2 - i * 0.25); ctx.beginPath(); ctx.moveTo(bx - ll / 2 + rng.gauss(0, bs * 0.2), yy); ctx.lineTo(bx + ll / 2, yy); ctx.stroke(); }
      }
      // seal stamp: abstract red mark, no text
      if (p.seal) {
        const ss = u * 0.05, sx = rng.chance(0.5) ? w - ss * 2.2 : ss * 1.2, sy = h - ss * 2.2;
        ctx.fillStyle = 'rgba(178,34,34,0.85)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(sx, sy, ss, ss, ss * 0.12) : ctx.rect(sx, sy, ss, ss); ctx.fill();
        ctx.strokeStyle = C.rgba(bg, 0.9); ctx.lineWidth = ss * 0.07; ctx.lineCap = 'square';
        for (let i = 0; i < 5; i++) {
          const x0 = sx + ss * rng.range(0.2, 0.8), y0 = sy + ss * rng.range(0.2, 0.8);
          ctx.beginPath(); ctx.moveTo(x0, y0);
          if (rng.chance(0.5)) ctx.lineTo(x0 + ss * rng.range(-0.25, 0.25), y0); else ctx.lineTo(x0, y0 + ss * rng.range(-0.25, 0.25));
          ctx.stroke();
        }
        ctx.strokeRect(sx + ss * 0.1, sy + ss * 0.1, ss * 0.8, ss * 0.8);
      }
      A.draw.paper(ctx, t, paper === 'night' ? 0.4 : 1.3);
    },
  });

  /* ============================ PAPER CUT ============================ */
  A.register({
    id: 'papercut', name: 'Paper Cut', category: 'Art', blurb: 'Layered paper with soft shadows',
    fx: { grain: 0.12, vignette: 0.15 },
    params: [
      P.palette(),
      P.select('shape', 'Shape', [{ value: 'auto', label: 'Surprise me' }, { value: 'waves', label: 'Waves' }, { value: 'hills', label: 'Hills' }, { value: 'portal', label: 'Portal' }], 'auto'),
      P.range('layers', 'Layers', 4, 14, 8, 1),
      P.range('wave', 'Waviness', 0.2, 2, 1),
      P.range('depth', 'Shadow depth', 0, 1.5, 0.8),
      P.toggle('mono', 'One color', false),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const pal = A.getPalette(p.palette, rng);
      const shape = rng.or(p.shape, rng.pick(['waves', 'hills', 'portal', 'waves']), p.shape);
      const n = p.layers;
      let colors;
      if (p.mono) {
        const base = rng.pick(pal.inks);
        colors = Array.from({ length: n }, (_, i) => C.lerp(C.lerp(base, [255, 255, 255], 0.75), C.mul(base, 0.55), i / (n - 1)));
      } else {
        const stops = [pal.bg].concat(rng.shuffle(pal.inks).slice(0, 3));
        colors = Array.from({ length: n }, (_, i) => C.ramp(stops, i / (n - 1)));
      }
      fillBg(ctx, t, colors[0]);
      const off = rng.range(0, 999);
      const cx = w * rng.range(0.35, 0.65), cy = h * rng.range(0.35, 0.65);
      for (let L = 1; L < n; L++) {
        const k = L / (n - 1);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.38)';
        ctx.shadowBlur = u * 0.025 * p.depth;
        ctx.shadowOffsetY = -u * 0.006 * p.depth;
        ctx.shadowOffsetX = 0;
        ctx.fillStyle = C.rgba(colors[L]);
        ctx.beginPath();
        if (shape === 'portal') {
          ctx.shadowOffsetY = u * 0.004 * p.depth;
          const R = Math.hypot(w, h) * 0.6 * (0.06 + 0.86 * (L - 1) / Math.max(1, n - 2)); // far rings first, nearer frames on top
          const N = 240;
          ctx.rect(-w, -h, w * 3, h * 3);
          for (let i = N; i >= 0; i--) {
            const a = (i / N) * TAU;
            const rr = R * (1 + 0.12 * p.wave * noise.n2(Math.cos(a) * 1.2 + off + L, Math.sin(a) * 1.2 + L * 0.7));
            const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
            i === N ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill('evenodd');
        } else {
          const baseY = shape === 'hills' ? h * (0.25 + 0.72 * k) : h * (0.12 + 0.86 * k);
          const amp = u * 0.08 * p.wave * (shape === 'hills' ? 1.4 : 1);
          const N = 200;
          ctx.moveTo(-10, h + 10);
          for (let i = 0; i <= N; i++) {
            const x = (i / N) * w;
            const xx = x / u;
            const y = shape === 'hills'
              ? baseY - amp * (0.6 + noise.fbm2(xx * 1.1 + off + L * 3.1, L, 3))
              : baseY + amp * (Math.sin(xx * (2.2 + L * 0.13) + L * 1.7 + off) * 0.5 + noise.n2(xx * 1.3 + off, L * 2.3) * 0.7);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w + 10, h + 10); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      A.draw.paper(ctx, t, 0.55);
    },
  });

  /* ============================ LOW POLY ============================ */
  A.register({
    id: 'lowpoly', name: 'Low Poly', category: 'Art', blurb: 'Faceted gradients like cut crystal',
    fx: { grain: 0.05, vignette: 0.2 },
    params: [
      P.palette(),
      P.range('cells', 'Facets', 6, 60, 16, 1),
      P.range('jitter', 'Randomness', 0, 1, 0.75),
      P.range('shade', 'Light & shadow', 0, 1, 0.4),
      P.toggle('edges', 'Show edges', false),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u, noise } = t;
      const pal = A.getPalette(p.palette, rng);
      // a clean gradient across the picture through 3 palette colours, gently bent by noise
      const chroma = (c) => Math.max(...c) - Math.min(...c);
      let pool = pal.all.filter((c) => chroma(c) > 40);
      if (pool.length < 3) pool = pal.all.slice();
      const stops = rng.shuffle(pool).slice(0, 3).sort((a, b) => C.lum(a) - C.lum(b));
      if (rng.chance(0.5)) stops.reverse();
      const ga = rng.range(0, Math.PI * 2), gx = Math.cos(ga), gy = Math.sin(ga);
      const span = Math.abs(gx) * w + Math.abs(gy) * h;
      const field = (x, y) => {
        let tt = ((x - w / 2) * gx + (y - h / 2) * gy) / span + 0.5;
        tt += noise.n2(x / u * 1.2, y / u * 1.2) * 0.08;
        return C.ramp(stops, tt);
      };
      const nx = Math.max(3, Math.round(p.cells * Math.sqrt(t.aspect))), ny = Math.max(3, Math.round(p.cells / Math.sqrt(t.aspect)));
      const cw = w / nx, ch = h / ny;
      const pts = [];
      for (let j = 0; j <= ny; j++) {
        const row = [];
        for (let i = 0; i <= nx; i++) {
          const edgeX = i === 0 || i === nx, edgeY = j === 0 || j === ny;
          row.push([i * cw + (edgeX ? 0 : rng.range(-0.45, 0.45) * cw * p.jitter), j * ch + (edgeY ? 0 : rng.range(-0.45, 0.45) * ch * p.jitter)]);
        }
        pts.push(row);
      }
      const light = [-0.5, -0.7, 0.5];
      const tri = (a, b, c) => {
        const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3;
        let col = field(mx, my);
        // fake facet normal from noise height for crystal shading
        const hgt = (q) => noise.fbm2(q[0] / u * 2.5, q[1] / u * 2.5, 3) * u * 0.25;
        const ax = b[0] - a[0], ay = b[1] - a[1], az = hgt(b) - hgt(a);
        const bx = c[0] - a[0], by = c[1] - a[1], bz = hgt(c) - hgt(a);
        let nx2 = ay * bz - az * by, ny2 = az * bx - ax * bz, nz2 = ax * by - ay * bx;
        const l = Math.hypot(nx2, ny2, nz2) || 1; nx2 /= l; ny2 /= l; nz2 /= l; if (nz2 < 0) { nx2 = -nx2; ny2 = -ny2; nz2 = -nz2; }
        const dif = nx2 * light[0] + ny2 * light[1] + nz2 * light[2];
        col = C.mul(col, 1 + (dif - 0.5) * 0.5 * p.shade + rng.range(-0.03, 0.03));
        ctx.fillStyle = C.rgba(col);
        ctx.strokeStyle = p.edges ? C.rgba([255, 255, 255], 0.18) : C.rgba(col);
        ctx.lineWidth = p.edges ? Math.max(1, u * 0.0012) : 1;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = pts[j][i], b = pts[j][i + 1], c = pts[j + 1][i], d = pts[j + 1][i + 1];
        if (rng.chance(0.5)) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
      }
    },
  });

  /* ============================ STAINED GLASS (shader) ============================ */
  const GLASS_FS = `
uniform vec3 uP0, uP1, uP2, uP3, uP4;
uniform float uCells, uRose, uSym, uLead, uGlow;
uniform vec2 uCenter;
vec3 palCol(float h){
  return h < 0.2 ? uP0 : h < 0.4 ? uP1 : h < 0.6 ? uP2 : h < 0.8 ? uP3 : uP4;
}
void main(){
  vec2 fc = gl_FragCoord.xy + uOff;
  vec2 uv = (fc - 0.5 * uRes) / uRes.y;
  vec2 q = uv - uCenter;
  vec2 p = uv * uCells;
  if (uRose > 0.5) {
    float r = length(q), a = atan(q.y, q.x);
    float seg = TAU / uSym;
    a = mod(a, seg); a = abs(a - seg * 0.5);
    // map folded polar back to a plane so cells radiate in rings
    p = vec2(cos(a), sin(a)) * r * uCells;
    p.x = r * uCells * 1.2;
    p.y = a * r * uCells * 1.4;
  }
  vec2 ip = floor(p), fp = fract(p);
  float d1 = 9., d2 = 9.; vec2 id1 = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 g = vec2(x, y);
    vec2 o = hash22(ip + g + uSeed.xy * 31.);
    vec2 rr = g + 0.15 + 0.7 * o - fp;
    float d = dot(rr, rr);
    if (d < d1) { d2 = d1; d1 = d; id1 = ip + g; } else if (d < d2) d2 = d;
  }
  float edge = sqrt(d2) - sqrt(d1);
  float h = hash12(id1 + uSeed.zw * 17.);
  vec3 glass = palCol(h);
  // glass texture: streaks and bubbles
  float tex = fbm(p * 3. + h * 10., 4);
  glass *= 0.75 + 0.5 * tex;
  glass *= 0.85 + 0.3 * hash12(id1 * 1.7);
  // light from behind, brightest at the center
  float lightR = exp(-dot(q, q) * 1.4);
  vec3 lit = glass * (0.45 + uGlow * (0.6 + 1.3 * lightR));
  lit += glass * glass * 0.6 * pow(max(0., 1. - sqrt(d1) * 1.3), 3.) * uGlow;
  // lead came
  float pw = uCells / uRes.y * 1.5;
  float lead = smoothstep(uLead * 0.09, uLead * 0.09 + pw * (uRose > 0.5 ? 3. : 1.), edge);
  vec3 leadCol = vec3(0.06, 0.06, 0.07) + 0.12 * smoothstep(0.0, uLead * 0.09, edge) * (1. - lead);
  vec3 col = mix(leadCol, lit, lead);
  if (uRose > 0.5) {
    float r = length(q);
    float rim = smoothstep(0.47, 0.465, r);
    float ring = smoothstep(0.012, 0.0, abs(r - 0.47)) ;
    col = mix(vec3(0.05, 0.045, 0.05) + fbm(uv * 8., 3) * 0.04, col, rim);
    col = mix(col, vec3(0.12, 0.11, 0.1), ring);
  }
  col = 1. - exp(-col * 1.4);
  fragColor = vec4(col + dither(fc), 1.);
}`;
  A.register({
    id: 'glass', name: 'Stained Glass', category: 'Art', blurb: 'Jewel-toned glass lit from behind',
    fx: { grain: 0.08, vignette: 0.3 },
    params: [
      P.palette(),
      P.select('form', 'Form', [{ value: 'auto', label: 'Surprise me' }, { value: 'mosaic', label: 'Mosaic' }, { value: 'rose', label: 'Rose window' }], 'auto'),
      P.range('cells', 'Pieces', 3, 20, 8, 1),
      P.range('sym', 'Symmetry', 6, 24, 12, 1),
      P.range('lead', 'Lead lines', 0.2, 2, 1),
      P.range('glow', 'Light', 0.3, 1.6, 1),
    ],
    async render(ctx, t, p) {
      const { rng } = t;
      const pal = A.getPalette(p.palette, rng);
      const cols = rng.shuffle(pal.all).map(C.f);
      const rose = p.form === 'rose' || (p.form === 'auto' && rng.chance(0.5));
      await t.shade(GLASS_FS, {
        uP0: cols[0], uP1: cols[1], uP2: cols[2], uP3: cols[3], uP4: cols[4], uCells: p.cells, uRose: rose ? 1 : 0, uSym: p.sym,
        uLead: p.lead, uGlow: p.glow, uCenter: [0, 0],
      });
    },
  });

  /* ============================ MANDALA ============================ */
  A.register({
    id: 'mandala', name: 'Mandala', category: 'Art', blurb: 'Intricate symmetric ornament',
    fx: { grain: 0.1, vignette: 0.25 },
    params: [
      P.palette(),
      P.range('sym', 'Symmetry', 6, 32, 16, 1),
      P.range('rings', 'Rings', 4, 16, 9, 1),
      P.range('size', 'Size', 0.5, 1.6, 1.05),
      P.toggle('dark', 'Dark background', true),
      P.toggle('gold', 'Gold ink', false),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const pal = A.getPalette(p.palette, rng);
      const bg = p.dark ? C.lerp(pal.inks[rng.int(0, pal.inks.length - 1)], [6, 6, 10], 0.88) : pal.bg;
      fillBg(ctx, t, bg);
      const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, u * 0.7);
      glow.addColorStop(0, C.rgba(C.lerp(bg, [255, 255, 255], p.dark ? 0.08 : 0.3), 1)); glow.addColorStop(1, C.rgba(bg, 0));
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      const inks = p.gold ? [[212, 175, 55], [240, 210, 120], [170, 130, 40]] : pal.inks.filter((c) => Math.abs(C.lum(c) - C.lum(bg)) > 0.15);
      const colors = inks.length ? inks : pal.inks;
      const R = u * 0.48 * p.size;
      ctx.translate(w / 2, h / 2);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const motifs = ['petal', 'dots', 'arch', 'spike', 'leaf', 'beads', 'lines', 'scallop'];
      let r0 = R * 0.06;
      // center
      ctx.fillStyle = C.rgba(rng.pick(colors)); ctx.beginPath(); ctx.arc(0, 0, r0, 0, TAU); ctx.fill();
      for (let ring = 0; ring < p.rings; ring++) {
        const r1 = r0 + (R - R * 0.06) / p.rings * rng.range(0.8, 1.2);
        const m = rng.pick(motifs);
        const n = p.sym * (ring > p.rings / 2 && rng.chance(0.5) ? 2 : 1);
        const col = rng.pick(colors), col2 = rng.pick(colors);
        const lw = u * 0.0028;
        ctx.lineWidth = lw;
        for (let i = 0; i < n; i++) {
          ctx.save();
          ctx.rotate((i / n) * TAU + (ring % 2 ? Math.PI / n : 0));
          const span = (TAU / n) * r1;
          const mid = (r0 + r1) / 2, dr = r1 - r0;
          ctx.strokeStyle = C.rgba(col); ctx.fillStyle = C.rgba(col, 0.92);
          if (m === 'petal') {
            ctx.beginPath(); ctx.moveTo(r0, 0); ctx.quadraticCurveTo(mid, span * 0.45, r1, 0); ctx.quadraticCurveTo(mid, -span * 0.45, r0, 0); ctx.fill();
            ctx.strokeStyle = C.rgba(col2); ctx.beginPath(); ctx.moveTo(r0 + dr * 0.15, 0); ctx.lineTo(r1 - dr * 0.15, 0); ctx.stroke();
          } else if (m === 'dots') {
            ctx.beginPath(); ctx.arc(mid, 0, Math.min(dr, span) * 0.28, 0, TAU); ctx.fill();
            ctx.fillStyle = C.rgba(col2); ctx.beginPath(); ctx.arc(mid, 0, Math.min(dr, span) * 0.1, 0, TAU); ctx.fill();
          } else if (m === 'arch') {
            ctx.beginPath(); ctx.moveTo(r0, -span * 0.5); ctx.quadraticCurveTo(r1 * 1.05, 0, r0, span * 0.5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(r0, -span * 0.3); ctx.quadraticCurveTo(r1 * 0.9, 0, r0, span * 0.3); ctx.stroke();
          } else if (m === 'spike') {
            ctx.beginPath(); ctx.moveTo(r0, -span * 0.35); ctx.lineTo(r1, 0); ctx.lineTo(r0, span * 0.35); ctx.closePath(); ctx.fill();
            ctx.fillStyle = C.rgba(bg, 0.7); ctx.beginPath(); ctx.moveTo(r0, -span * 0.15); ctx.lineTo(r0 + dr * 0.6, 0); ctx.lineTo(r0, span * 0.15); ctx.closePath(); ctx.fill();
          } else if (m === 'leaf') {
            ctx.beginPath(); ctx.moveTo(r0, 0); ctx.bezierCurveTo(mid, span * 0.6, r1, span * 0.1, r1, 0); ctx.bezierCurveTo(r1, -span * 0.1, mid, -span * 0.6, r0, 0); ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(r0, 0); ctx.quadraticCurveTo(mid, span * 0.1, r1, 0); ctx.stroke();
          } else if (m === 'beads') {
            for (let b = 0; b < 3; b++) { ctx.beginPath(); ctx.arc(r0 + dr * (0.2 + b * 0.3), 0, Math.min(dr * 0.1, span * 0.18) * (1 - b * 0.2), 0, TAU); ctx.fill(); }
          } else if (m === 'lines') {
            for (let b = -1; b <= 1; b++) { ctx.beginPath(); ctx.moveTo(r0, b * span * 0.15); ctx.lineTo(r1, b * span * 0.25); ctx.stroke(); }
          } else if (m === 'scallop') {
            ctx.beginPath(); ctx.arc(r0, 0, span * 0.5, -Math.PI / 2, Math.PI / 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(r0, 0, span * 0.32, -Math.PI / 2, Math.PI / 2); ctx.fill();
          }
          ctx.restore();
        }
        // separating circle
        ctx.strokeStyle = C.rgba(rng.pick(colors), 0.8); ctx.lineWidth = lw * rng.range(0.6, 1.8);
        ctx.beginPath(); ctx.arc(0, 0, r1, 0, TAU); ctx.stroke();
        r0 = r1;
        await t.job.yield();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!p.dark) A.draw.paper(ctx, t, 0.8);
    },
  });

  /* ============================ BAUHAUS ============================ */
  A.register({
    id: 'bauhaus', name: 'Bauhaus', category: 'Art', blurb: 'Bold geometry in a modernist grid',
    fx: { grain: 0.2, vignette: 0 },
    params: [
      P.palette('Bauhaus'),
      P.range('cols', 'Columns', 2, 12, 5, 1),
      P.range('variety', 'Variety', 0, 1, 0.7),
      P.range('gap', 'Gutter', 0, 1, 0),
    ],
    async render(ctx, t, p) {
      const { rng, w, h, u } = t;
      const pal = A.getPalette(p.palette, rng);
      fillBg(ctx, t, pal.bg);
      const cols = p.cols, size = w / cols, rows = Math.ceil(h / size);
      const oy = (h - rows * size) / 2;
      const gap = size * 0.08 * p.gap;
      const inks = pal.inks;
      const kinds = ['quarter', 'half', 'circle', 'triangle', 'stripes', 'rings', 'square', 'diag', 'dot', 'leaf'];
      const pool = kinds.slice(0, Math.max(3, Math.round(3 + p.variety * (kinds.length - 3))));
      let prev = [];
      for (let j = 0; j < rows; j++) {
        const row = [];
        for (let i = 0; i < cols; i++) {
          const x = i * size + gap, y = oy + j * size + gap, s = size - gap * 2;
          let bgc, fg;
          do { bgc = rng.pick(inks.concat([pal.bg])); } while ((row[i - 1] && bgc === row[i - 1]) || (prev[i] && bgc === prev[i]));
          do { fg = rng.pick(inks.concat([pal.bg])); } while (fg === bgc);
          row.push(bgc);
          ctx.fillStyle = C.rgba(bgc); ctx.fillRect(x, y, s, s);
          ctx.fillStyle = C.rgba(fg); ctx.strokeStyle = C.rgba(fg);
          const k = rng.pick(pool);
          ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
          ctx.translate(x + s / 2, y + s / 2); ctx.rotate(rng.int(0, 3) * Math.PI / 2); ctx.translate(-s / 2, -s / 2);
          ctx.beginPath();
          if (k === 'quarter') { ctx.moveTo(0, 0); ctx.arc(0, 0, s, 0, Math.PI / 2); ctx.closePath(); ctx.fill(); }
          else if (k === 'half') { ctx.arc(s / 2, s, s / 2, Math.PI, 0); ctx.fill(); }
          else if (k === 'circle') { ctx.arc(s / 2, s / 2, s * 0.38, 0, TAU); ctx.fill(); }
          else if (k === 'triangle') { ctx.moveTo(0, s); ctx.lineTo(s / 2, 0); ctx.lineTo(s, s); ctx.fill(); }
          else if (k === 'stripes') { const n = rng.int(3, 6); for (let b = 0; b < n; b++) ctx.fillRect(0, (b * s) / n, s, s / n / 2); }
          else if (k === 'rings') { ctx.lineWidth = s * 0.07; for (let b = 1; b <= 4; b++) { ctx.beginPath(); ctx.arc(0, 0, (b * s) / 4.2, 0, Math.PI / 2); ctx.stroke(); } }
          else if (k === 'square') { ctx.fillRect(s * 0.25, s * 0.25, s * 0.5, s * 0.5); }
          else if (k === 'diag') { ctx.moveTo(0, 0); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.fill(); }
          else if (k === 'dot') { ctx.arc(s * 0.3, s * 0.3, s * 0.14, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(s * 0.7, s * 0.7, s * 0.14, 0, TAU); ctx.fill(); }
          else if (k === 'leaf') { ctx.moveTo(0, s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(s, s, 0, s); ctx.fill(); }
          ctx.restore();
        }
        prev = row;
      }
      A.draw.paper(ctx, t, 0.9);
    },
  });
})();
