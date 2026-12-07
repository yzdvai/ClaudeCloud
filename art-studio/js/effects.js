/* Aether — artistic effects that can be applied to any style */
(function () {
  'use strict';
  const A = window.Aether, C = A.color;
  const TAU = Math.PI * 2;

  /** Downscaled copy of the canvas as raw RGBA, for sampling colours and gradients cheaply. */
  function sampleGrid(src, gw, gh) {
    const c = document.createElement('canvas'); c.width = gw; c.height = gh;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    // step down in halves for a cleaner average
    let cur = src, cw = src.width, ch = src.height;
    while (cw / 2 > gw * 1.5 && ch / 2 > gh * 1.5) {
      const t = document.createElement('canvas'); t.width = Math.round(cw / 2); t.height = Math.round(ch / 2);
      t.getContext('2d').drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
    x.drawImage(cur, 0, 0, gw, gh);
    const d = x.getImageData(0, 0, gw, gh).data;
    return {
      w: gw, h: gh, d,
      at(i, j) { i = Math.max(0, Math.min(gw - 1, i | 0)); j = Math.max(0, Math.min(gh - 1, j | 0)); const k = (j * gw + i) * 4; return [d[k], d[k + 1], d[k + 2]]; },
      lum(i, j) { const c = this.at(i, j); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; },
      canvas: c,
    };
  }
  function snapshot(ctx) { const c = document.createElement('canvas'); c.width = ctx.canvas.width; c.height = ctx.canvas.height; c.getContext('2d').drawImage(ctx.canvas, 0, 0); return c; }

  const E = (A.effects = {});

  /* ---------- Pixel art: chunky pixels, limited colours, ordered dithering ---------- */
  E.pixel = {
    label: 'Pixel art',
    async apply(ctx, w, h, amt) {
      const u = Math.min(w, h);
      const block = Math.max(2, u * (0.004 + amt * 0.016));
      const gw = Math.max(8, Math.round(w / block)), gh = Math.max(8, Math.round(h / block));
      const g = sampleGrid(ctx.canvas, gw, gh);
      const levels = Math.round(7 - amt * 3);
      const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const c = g.canvas.getContext('2d');
      const id = c.getImageData(0, 0, gw, gh);
      const d = id.data;
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const k = (j * gw + i) * 4;
        const th = (bayer[(j % 4) * 4 + (i % 4)] / 16 - 0.5) * (255 / levels);
        for (let ch = 0; ch < 3; ch++) {
          const v = d[k + ch] + th;
          d[k + ch] = Math.max(0, Math.min(255, Math.round((v / 255) * (levels - 1)) * (255 / (levels - 1))));
        }
      }
      c.putImageData(id, 0, 0);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(g.canvas, 0, 0, w, h);
      ctx.restore();
    },
  };

  /* ---------- Halftone: CMYK dot screens on paper ---------- */
  E.halftone = {
    label: 'Halftone',
    async apply(ctx, w, h, amt, rng, job) {
      const u = Math.min(w, h);
      const cell = Math.max(3, u * (0.005 + amt * 0.02));
      const g = sampleGrid(ctx.canvas, Math.max(8, Math.round(w / cell * 2)), Math.max(8, Math.round(h / cell * 2)));
      ctx.fillStyle = '#f7f3ea'; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'multiply';
      const screens = [
        { ang: 15, col: 'rgb(0,174,239)', f: (c) => 1 - c[0] / 255 },
        { ang: 75, col: 'rgb(236,0,140)', f: (c) => 1 - c[1] / 255 },
        { ang: 0, col: 'rgb(255,236,0)', f: (c) => 1 - c[2] / 255 },
        { ang: 45, col: 'rgb(35,31,32)', f: (c) => Math.max(0, Math.min(1 - c[0] / 255, 1 - c[1] / 255, 1 - c[2] / 255) - 0.15) * 1.2 },
      ];
      const diag = Math.hypot(w, h);
      for (const s of screens) {
        const a = (s.ang * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
        ctx.fillStyle = s.col;
        const n = Math.ceil(diag / cell) + 2;
        for (let j = -n / 2; j < n / 2; j++) {
          ctx.beginPath();
          for (let i = -n / 2; i < n / 2; i++) {
            const lx = i * cell, ly = j * cell;
            const x = w / 2 + lx * ca - ly * sa, y = h / 2 + lx * sa + ly * ca;
            if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
            const c = g.at((x / w) * g.w, (y / h) * g.h);
            let v = s.f(c);
            if (v <= 0.02) continue;
            const r = cell * 0.62 * Math.sqrt(Math.min(1, v));
            ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU);
          }
          ctx.fill();
        }
        await job.yield();
      }
      ctx.globalCompositeOperation = 'source-over';
    },
  };

  /* ---------- Poster / screen print: flat tones, slight misregistration ---------- */
  E.poster = {
    label: 'Screen print',
    async apply(ctx, w, h, amt, rng) {
      const u = Math.min(w, h);
      const gw = Math.max(16, Math.round(w / Math.max(1.5, u * 0.0018))), gh = Math.max(16, Math.round(h / Math.max(1.5, u * 0.0018)));
      const g = sampleGrid(ctx.canvas, gw, gh);
      // soften so flat areas form
      const soft = sampleGrid(g.canvas, Math.max(8, Math.round(gw / (2 + amt * 3))), Math.max(8, Math.round(gh / (2 + amt * 3))));
      const c = g.canvas.getContext('2d');
      c.imageSmoothingEnabled = true; c.drawImage(soft.canvas, 0, 0, gw, gh);
      const id = c.getImageData(0, 0, gw, gh), d = id.data;
      const levels = Math.round(5 - amt * 2);
      for (let k = 0; k < d.length; k += 4) {
        for (let ch = 0; ch < 3; ch++) d[k + ch] = Math.round((d[k + ch] / 255) * (levels - 1)) * (255 / (levels - 1));
      }
      c.putImageData(id, 0, 0);
      ctx.fillStyle = '#f4efe4'; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      // two offset impressions for a hand-pulled print feel
      const off = u * 0.002;
      ctx.globalAlpha = 0.9; ctx.drawImage(g.canvas, -off, off * 0.6, w, h);
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.35; ctx.drawImage(g.canvas, off, -off * 0.4, w, h);
      ctx.restore();
      A.draw.paper(ctx, { w, h, u, rng }, 0.9);
    },
  };

  /* ---------- Mosaic: square tiles with grout ---------- */
  E.mosaic = {
    label: 'Mosaic',
    async apply(ctx, w, h, amt, rng, job) {
      const u = Math.min(w, h);
      const cell = Math.max(4, u * (0.008 + amt * 0.025));
      const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
      const g = sampleGrid(ctx.canvas, gw, gh);
      ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, w, h);
      const gap = cell * 0.09;
      for (let j = 0; j < gh; j++) {
        for (let i = 0; i < gw; i++) {
          const c = C.mul(g.at(i, j), rng.range(0.9, 1.08));
          const x = i * cell + gap / 2 + rng.range(-1, 1) * gap * 0.4, y = j * cell + gap / 2 + rng.range(-1, 1) * gap * 0.4;
          const s = cell - gap;
          ctx.save(); ctx.translate(x + s / 2, y + s / 2); ctx.rotate(rng.range(-0.05, 0.05));
          const gr = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
          gr.addColorStop(0, C.rgba(C.lerp(c, [255, 255, 255], 0.12))); gr.addColorStop(1, C.rgba(C.mul(c, 0.88)));
          ctx.fillStyle = gr; ctx.fillRect(-s / 2, -s / 2, s, s);
          ctx.restore();
        }
        if (j % 20 === 0) await job.yield();
      }
    },
  };

  /* ---------- Oil paint: layered, oriented brush strokes ---------- */
  E.oil = {
    label: 'Oil paint',
    async apply(ctx, w, h, amt, rng, job) {
      const u = Math.min(w, h);
      const src = snapshot(ctx);
      const gw = Math.max(32, Math.round(w / Math.max(1, u * 0.002))), gh = Math.max(32, Math.round(h / Math.max(1, u * 0.002)));
      const g = sampleGrid(src, gw, gh);
      const blurG = sampleGrid(src, Math.max(16, Math.round(gw / 6)), Math.max(16, Math.round(gh / 6)));
      // stroke direction: perpendicular to the luminance gradient of a blurred copy
      const dir = (x, y) => {
        const i = (x / w) * blurG.w, j = (y / h) * blurG.h;
        const gx = blurG.lum(i + 1, j) - blurG.lum(i - 1, j), gy = blurG.lum(i, j + 1) - blurG.lum(i, j - 1);
        if (Math.abs(gx) + Math.abs(gy) < 0.004) return null;
        return Math.atan2(gy, gx) + Math.PI / 2;
      };
      const noise = A.makeNoise(rng.random);
      const passes = [0.05, 0.026, 0.014, 0.008].map((s) => s * (0.6 + amt * 1.1));
      ctx.lineCap = 'round';
      let n = 0;
      for (let pi = 0; pi < passes.length; pi++) {
        const size = u * passes[pi];
        const step = size * 0.7;
        for (let y = -step; y < h + step; y += step) {
          for (let x = -step; x < w + step; x += step) {
            const px = x + rng.range(-0.5, 0.5) * step, py = y + rng.range(-0.5, 0.5) * step;
            const c0 = g.at((px / w) * g.w, (py / h) * g.h);
            // later passes only repaint where detail is needed
            if (pi > 0) {
              const cb = blurG.at((px / w) * blurG.w, (py / h) * blurG.h);
              const diff = Math.abs(c0[0] - cb[0]) + Math.abs(c0[1] - cb[1]) + Math.abs(c0[2] - cb[2]);
              if (diff < 18 * pi && rng.chance(0.75)) continue;
            }
            let a = dir(px, py);
            if (a === null) a = noise.n2(px / u * 3, py / u * 3) * Math.PI;
            const len = size * rng.range(1.2, 2.6);
            const bend = rng.range(-0.25, 0.25);
            const col = C.mul(c0, rng.range(0.94, 1.06));
            const dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
            const nx = -Math.sin(a) * len * bend, ny = Math.cos(a) * len * bend;
            ctx.strokeStyle = C.rgba(col, 0.92);
            ctx.lineWidth = size * rng.range(0.55, 0.85);
            ctx.beginPath(); ctx.moveTo(px - dx, py - dy); ctx.quadraticCurveTo(px + nx, py + ny, px + dx, py + dy); ctx.stroke();
            // impasto highlight along one edge of the stroke
            ctx.strokeStyle = C.rgba(C.lerp(col, [255, 255, 255], 0.35), 0.18);
            ctx.lineWidth = size * 0.12;
            const hx = -Math.sin(a) * size * 0.22, hy = Math.cos(a) * size * 0.22;
            ctx.beginPath(); ctx.moveTo(px - dx - hx, py - dy - hy); ctx.quadraticCurveTo(px + nx - hx, py + ny - hy, px + dx - hx, py + dy - hy); ctx.stroke();
            if (++n % 3000 === 0) { await job.yield(); if (job.cancelled()) return; }
          }
        }
      }
      // canvas weave
      ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.12;
      const t = document.createElement('canvas'); t.width = t.height = 8; const tc = t.getContext('2d');
      tc.fillStyle = '#808080'; tc.fillRect(0, 0, 8, 8); tc.fillStyle = '#b0b0b0'; tc.fillRect(0, 0, 4, 4); tc.fillRect(4, 4, 4, 4);
      const pat = ctx.createPattern(t, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(Math.max(0.5, u / 1400)));
      ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h); ctx.restore();
    },
  };

  /* ---------- Pencil sketch: edges and cross-hatching on paper ---------- */
  E.sketch = {
    label: 'Pencil sketch',
    async apply(ctx, w, h, amt, rng, job) {
      const u = Math.min(w, h);
      const src = snapshot(ctx);
      const gw = Math.max(32, Math.round(w / Math.max(1, u * 0.0025))), gh = Math.max(32, Math.round(h / Math.max(1, u * 0.0025)));
      const g = sampleGrid(src, gw, gh);
      // normalise contrast
      let lo = 1, hi = 0;
      for (let k = 0; k < g.d.length; k += 16) { const l = (0.2126 * g.d[k] + 0.7152 * g.d[k + 1] + 0.0722 * g.d[k + 2]) / 255; lo = Math.min(lo, l); hi = Math.max(hi, l); }
      const L = (x, y) => (g.lum((x / w) * g.w, (y / h) * g.h) - lo) / Math.max(0.05, hi - lo);
      ctx.fillStyle = '#f5f1e8'; ctx.fillRect(0, 0, w, h);
      ctx.lineCap = 'round';
      const sp = u * (0.006 + amt * 0.008);
      const layers = [{ th: 0.78, ang: 0.8 }, { th: 0.58, ang: -0.8 }, { th: 0.38, ang: 0.1 }, { th: 0.2, ang: 1.6 }];
      const seg = sp * 1.2;
      for (const layer of layers) {
        const ca = Math.cos(layer.ang), sa = Math.sin(layer.ang);
        const diag = Math.hypot(w, h);
        ctx.strokeStyle = 'rgba(40,38,36,0.55)';
        ctx.lineWidth = Math.max(0.6, u * 0.0009);
        for (let o = -diag / 2; o < diag / 2; o += sp) {
          let drawing = false;
          ctx.beginPath();
          for (let s = -diag / 2; s < diag / 2; s += seg) {
            const x = w / 2 + s * ca - o * sa + rng.range(-0.3, 0.3) * sp * 0.3, y = h / 2 + s * sa + o * ca;
            const inside = x >= 0 && y >= 0 && x < w && y < h && L(x, y) < layer.th + rng.range(-0.04, 0.04);
            if (inside) { if (!drawing) { ctx.moveTo(x, y); drawing = true; } else ctx.lineTo(x, y); }
            else drawing = false;
          }
          ctx.stroke();
        }
        await job.yield(); if (job.cancelled()) return;
      }
      // contour edges
      ctx.strokeStyle = 'rgba(25,24,22,0.7)';
      ctx.lineWidth = Math.max(0.8, u * 0.0013);
      const st = Math.max(1, Math.round(g.w / 500));
      ctx.beginPath();
      for (let j = 1; j < g.h - 1; j += st) for (let i = 1; i < g.w - 1; i += st) {
        const gx = g.lum(i + 1, j) - g.lum(i - 1, j), gy = g.lum(i, j + 1) - g.lum(i, j - 1);
        const m = Math.hypot(gx, gy);
        if (m > 0.12 - amt * 0.05) {
          const x = (i / g.w) * w, y = (j / g.h) * h, a = Math.atan2(gy, gx) + Math.PI / 2, l = (w / g.w) * st * 1.4;
          ctx.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        }
      }
      ctx.stroke();
      A.draw.paper(ctx, { w, h, u, rng }, 1);
    },
  };

  /* ---------- Kaleidoscope: mirror a wedge of the picture around the centre ---------- */
  E.kaleido = {
    label: 'Kaleidoscope',
    async apply(ctx, w, h, amt, rng) {
      const src = snapshot(ctx);
      const n = 2 * Math.round(3 + amt * 6); // even number of segments so mirrors line up
      const seg = (Math.PI * 2) / n;
      const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2 + 2;
      // mirror the most detailed spot: try a few candidates and keep the busiest one
      const g = sampleGrid(src, 48, Math.max(8, Math.round(48 * h / w)));
      let sx = w / 2, sy = h / 2, bestVar = -1;
      for (let c = 0; c < 14; c++) {
        const px = rng.range(0.4, 0.6), py = rng.range(0.4, 0.6);
        let m = 0, m2 = 0, k = 0;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const l = g.lum(px * g.w + i, py * g.h + j); m += l; m2 += l * l; k++; }
        const v = m2 / k - (m / k) ** 2;
        if (v > bestVar) { bestVar = v; sx = px * w; sy = py * h; }
      }
      const rot = rng.range(0, Math.PI * 2);
      // magnify so the sampled disc stays on the source (capped to keep detail); the backdrop fills any gap
      const avail = Math.min(sx, sy, w - sx, h - sy) * 0.98;
      const mag = R / avail;
      ctx.save();
      ctx.translate(w / 2, h / 2); ctx.scale(mag, mag); ctx.drawImage(src, -sx, -sy); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < n; i++) {
        ctx.save();
        ctx.translate(cx, cy);
        // odd wedges are mirror images: rotate one segment further, then flip
        ctx.rotate((i + (i % 2)) * seg);
        if (i % 2) ctx.scale(1, -1);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -0.003, seg + 0.003); ctx.closePath(); ctx.clip();
        ctx.rotate(rot);
        ctx.scale(mag, mag);
        ctx.drawImage(src, -sx, -sy);
        ctx.restore();
      }
      ctx.restore();
    },
  };

  /* ---------- Duotone: map brightness onto two colours ---------- */
  const DUOS = [['#1a1446', '#ff7a59'], ['#0b2a4a', '#7ef2d8'], ['#2a0f2f', '#ffd166'], ['#101820', '#f2aa4c'], ['#3a0ca3', '#f72585'], ['#14213d', '#e5e5e5'], ['#2b2d42', '#ef233c'], ['#003049', '#fcbf49']];
  E.duotone = {
    label: 'Duotone',
    async apply(ctx, w, h, amt, rng) {
      const pair = rng.pick(DUOS).map(C.hex);
      const lo = pair[0], hi = pair[1];
      const strip = 256;
      for (let y = 0; y < h; y += strip) {
        const hh = Math.min(strip, h - y);
        const id = ctx.getImageData(0, y, w, hh), d = id.data;
        for (let k = 0; k < d.length; k += 4) {
          let l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
          l = l * l * (3 - 2 * l); // a little contrast
          const r = lo[0] + (hi[0] - lo[0]) * l, g = lo[1] + (hi[1] - lo[1]) * l, b = lo[2] + (hi[2] - lo[2]) * l;
          const m = 0.35 + 0.65 * amt; // effect size blends with the original colours
          d[k] = d[k] + (r - d[k]) * m; d[k + 1] = d[k + 1] + (g - d[k + 1]) * m; d[k + 2] = d[k + 2] + (b - d[k + 2]) * m;
        }
        ctx.putImageData(id, 0, y);
      }
    },
  };

  /* ---------- Glitch: RGB split and displaced slices ---------- */
  E.glitch = {
    label: 'Glitch',
    async apply(ctx, w, h, amt, rng) {
      const u = Math.min(w, h);
      const src = snapshot(ctx);
      // channel split: red shifted one way, blue the other
      const shift = Math.max(1, u * 0.006 * (0.5 + amt * 1.5));
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const tint = (dx, rgb) => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(src, 0, 0);
        x.globalCompositeOperation = 'multiply'; x.fillStyle = rgb; x.fillRect(0, 0, w, h);
        ctx.drawImage(c, dx, 0);
      };
      tint(-shift, '#ff0000'); tint(0, '#00ff00'); tint(shift, '#0000ff');
      ctx.restore();
      // horizontal slices pushed sideways
      const n = Math.round(6 + amt * 18);
      for (let i = 0; i < n; i++) {
        const y = rng.random() * h, sh = u * rng.range(0.004, 0.04) * (0.5 + amt), dx = rng.gauss(0, u * 0.03 * (0.5 + amt));
        ctx.drawImage(ctx.canvas, 0, y, w, sh, dx, y, w, sh);
      }
      // faint scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      const gap = Math.max(2, Math.round(u / 360));
      for (let y = 0; y < h; y += gap * 2) ctx.fillRect(0, y, w, gap);
    },
  };

  /* ---------- Vintage film: faded blacks, warm cast, soft light leaks ---------- */
  E.vintage = {
    label: 'Vintage film',
    async apply(ctx, w, h, amt, rng) {
      const u = Math.min(w, h);
      const strip = 256;
      for (let y = 0; y < h; y += strip) {
        const hh = Math.min(strip, h - y);
        const id = ctx.getImageData(0, y, w, hh), d = id.data;
        for (let k = 0; k < d.length; k += 4) {
          let r = d[k], g = d[k + 1], b = d[k + 2];
          const l = 0.299 * r + 0.587 * g + 0.114 * b;
          // desaturate a little, lift the blacks, cross-process: warm highlights, teal-ish shadows
          r = l + (r - l) * (1 - amt * 0.35); g = l + (g - l) * (1 - amt * 0.35); b = l + (b - l) * (1 - amt * 0.35);
          r = 22 * amt + r * (1 - 0.12 * amt) + 18 * amt * (l / 255);
          g = 16 * amt + g * (1 - 0.1 * amt) + 6 * amt * (l / 255);
          b = 28 * amt + b * (1 - 0.18 * amt) - 10 * amt * (l / 255);
          d[k] = r; d[k + 1] = g; d[k + 2] = b;
        }
        ctx.putImageData(id, 0, y);
      }
      // light leaks from one or two edges
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 2; i++) {
        const x = rng.chance(0.5) ? -u * 0.1 : w + u * 0.1, y = rng.range(0, h), r = u * rng.range(0.5, 0.9);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const c = rng.pick([[255, 120, 40], [255, 70, 90], [255, 180, 80]]);
        g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${(0.75 * amt).toFixed(3)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
      // a few dust specks and hairlines
      ctx.fillStyle = 'rgba(255,250,240,0.5)';
      for (let i = 0; i < 40 * amt; i++) { ctx.beginPath(); ctx.arc(rng.random() * w, rng.random() * h, u * rng.range(0.0006, 0.002), 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,250,240,0.18)'; ctx.lineWidth = Math.max(0.6, u * 0.0008);
      for (let i = 0; i < 3 * amt; i++) { const x = rng.random() * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + rng.range(-1, 1) * u * 0.02, h); ctx.stroke(); }
    },
  };

  A.effectList = [{ id: 'none', label: 'None' }].concat(Object.keys(E).map((k) => ({ id: k, label: E[k].label })));
  A.applyEffect = async function (ctx, w, h, fx, rng, job) {
    const e = fx && fx.effect && E[fx.effect];
    if (!e) return;
    await e.apply(ctx, w, h, fx.effectAmt === undefined ? 0.5 : fx.effectAmt, rng, job);
  };
})();
