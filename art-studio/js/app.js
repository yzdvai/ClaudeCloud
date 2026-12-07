/* Aether — user interface */
(function () {
  'use strict';
  const A = window.Aether;
  const $ = (id) => document.getElementById(id);
  const CATEGORIES = ['Space', 'Nature', 'Art', 'Abstract'];
  const FORMATS = [
    { id: 'desktop', label: 'Desktop', r: [16, 9] },
    { id: 'phone', label: 'Phone', r: [9, 19.5] },
    { id: 'tablet', label: 'Tablet', r: [4, 3] },
    { id: 'square', label: 'Square', r: [1, 1] },
    { id: 'ultra', label: 'Ultrawide', r: [21, 9] },
    { id: 'dual', label: 'Dual screen', r: [32, 9] },
    { id: 'poster', label: 'Poster', r: [2, 3] },
    { id: 'screen', label: 'My screen', r: null },
  ];
  const QUALITIES = [
    { id: 'hd', label: 'HD', long: 1920 },
    { id: '2k', label: '2K', long: 2560 },
    { id: '4k', label: '4K', long: 3840 },
    { id: '8k', label: '8K', long: 7680 },
  ];
  const FILETYPES = [{ id: 'png', label: 'PNG' }, { id: 'jpg', label: 'JPG' }, { id: 'video', label: 'Video' }];
  const VIDEO_SECONDS = 8, VIDEO_MAX = 1920;
  const store = {
    get(k, d) { try { const v = localStorage.getItem('aether.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('aether.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  };

  const S = {
    cat: 'Space', gen: null, seed: A.newSeed(), params: {}, fx: { grain: 0.15, vignette: 0.2, effect: 'none', effectAmt: 0.5 },
    format: store.get('format', window.innerWidth < 700 && window.innerHeight > window.innerWidth ? 'phone' : (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) >= 700 && Math.max(screen.width, screen.height) <= 1400 ? 'tablet' : 'desktop')), quality: store.get('quality', '4k'), filetype: store.get('filetype', 'png'),
    history: store.get('history', []).filter((h) => h && h.gen && h.thumb), hIndex: -1, favs: store.get('favs', []),
  };
  const timings = store.get('timings', {});
  const GL_OK = A.hasWebGL2();

  /* ---------- sizes ---------- */
  function screenDims() {
    const dpr = window.devicePixelRatio || 1;
    return [Math.round(screen.width * dpr), Math.round(screen.height * dpr)];
  }
  function exportDims() {
    if (S.format === 'screen') {
      let [w, h] = screenDims();
      const q = QUALITIES.find((q) => q.id === S.quality);
      const k = Math.max(1, q.long / Math.max(w, h));
      return [Math.round(w * k), Math.round(h * k)];
    }
    const f = FORMATS.find((f) => f.id === S.format), q = QUALITIES.find((q) => q.id === S.quality);
    const [rw, rh] = f.r;
    if (rw >= rh) return [q.long, Math.round((q.long * rh) / rw)];
    return [Math.round((q.long * rw) / rh), q.long];
  }
  function aspect() { const [w, h] = exportDims(); return w / h; }

  /* ---------- toast ---------- */
  let toastT;
  function toast(msg, ms = 2600) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
  }

  /* ---------- left: tabs and style cards ---------- */
  function buildTabs() {
    $('tabs').innerHTML = CATEGORIES.map((c) => `<button role="tab" aria-selected="${c === S.cat}" data-cat="${c}" title="${A.generators.filter((g) => g.category === c).length} styles">${c}</button>`).join('');
    $('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.cat = b.dataset.cat; $('filter').value = ''; buildTabs(); buildCards(); };
  }
  const THUMB_KEY = 'thumbs.' + (A.VERSION || '1');
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('aether.thumbs.') && k !== 'aether.' + THUMB_KEY) localStorage.removeItem(k); } catch (e) { /* storage blocked */ }
  const thumbCache = store.get(THUMB_KEY, {});
  function buildCards() {
    const q = ($('filter').value || '').trim().toLowerCase();
    const gens = q ? A.generators.filter((g) => (g.name + ' ' + (g.blurb || '') + ' ' + g.category).toLowerCase().includes(q)) : A.generators.filter((g) => g.category === S.cat);
    $('cards').innerHTML = gens.map((g) => {
      const th = thumbCache[g.id];
      const off = g.gl && !GL_OK;
      return `<button class="card${off ? ' off' : ''}" data-id="${g.id}" aria-pressed="${S.gen && S.gen.id === g.id}" ${off ? 'title="Needs WebGL2 graphics, which this browser has turned off"' : ''}><span class="th ${th || off ? '' : 'loading'}" id="th-${g.id}" style="${th ? `background-image:url(${th})` : ''}">${off ? '<em>Needs 3D graphics</em>' : ''}</span><span class="nm">${g.name}</span><span class="bl">${g.blurb || ''}</span></button>`;
    }).join('');
    $('cards').onclick = (e) => { const b = e.target.closest('.card'); if (!b) return; if (b.classList.contains('off')) { toast('This style needs 3D graphics (WebGL2), which this browser has turned off.'); return; } selectGen(b.dataset.id, { newSeed: true }); };
  }
  function markCards() { document.querySelectorAll('.card').forEach((c) => c.setAttribute('aria-pressed', String(S.gen && c.dataset.id === S.gen.id))); }

  async function makeThumbs() {
    const todo = A.generators.filter((g) => !thumbCache[g.id] && (GL_OK || !g.gl));
    for (;;) {
      // always paint the visible tab's cards first
      const left = todo.filter((g) => !thumbCache[g.id] && !g._thumbTried);
      if (!left.length) break;
      const g = left.find((x) => x.category === S.cat) || left[0];
      g._thumbTried = true;
      await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 60)));
      while (busy) await new Promise((r) => setTimeout(r, 150));
      try {
        const cv = await A.render({ gen: g, seed: g.thumbSeed || 'thumb-a', params: g.thumbParams || {}, fx: Object.assign({ grain: 0.08 }, g.fx || {}, { effect: 'none' }), w: 320, h: 200 });
        if (!cv) continue;
        const url = cv.toDataURL('image/jpeg', 0.82);
        thumbCache[g.id] = url;
        const el = document.getElementById('th-' + g.id);
        if (el) { el.style.backgroundImage = `url(${url})`; el.classList.remove('loading'); }
      } catch (e) { console.warn('thumb failed', g.id, e); }
    }
    store.set(THUMB_KEY, thumbCache);
  }

  /* ---------- right: controls ---------- */
  function fmt(p, v) {
    if (p.type !== 'range') return '';
    if (p.step >= 1) return String(Math.round(v));
    const span = p.max - p.min;
    return Math.round(((v - p.min) / span) * 100) + '%';
  }
  function buildControls() {
    const g = S.gen;
    $('adjTitle').textContent = 'Adjust ' + g.name;
    const html = (g.params || []).map((p) => {
      const v = S.params[p.key];
      const id = 'p-' + p.key;
      if (p.type === 'range') {
        return `<div class="ctl"><label for="${id}">${p.label} <output id="o-${p.key}">${fmt(p, v)}</output></label><input type="range" id="${id}" data-k="${p.key}" min="${p.min}" max="${p.max}" step="${p.step || 0.01}" value="${v}"></div>`;
      }
      if (p.type === 'toggle') {
        return `<div class="ctl toggle"><label for="${id}" style="margin:0">${p.label}</label><input type="checkbox" id="${id}" data-k="${p.key}" ${v ? 'checked' : ''}></div>`;
      }
      if (p.type === 'select' && p.palette) {
        return `<div class="ctl"><div class="lb">${p.label}</div><div class="swatches" data-k="${p.key}">` + p.options.map((o) => {
          const cols = o.value === 'auto' ? ['#ef4f35', '#f2b134', '#2a9d8f', '#3a86ff', '#8338ec'] : A.palettes[o.value];
          return `<button class="sw" data-v="${o.value}" aria-pressed="${o.value === v}"><i>${cols.map((c) => `<b style="background:${c}"></b>`).join('')}</i>${o.label}</button>`;
        }).join('') + '</div></div>';
      }
      if (p.type === 'select' && p.options.length <= 7) {
        return `<div class="ctl"><div class="lb">${p.label}</div><div class="chips" data-k="${p.key}">` + p.options.map((o) => `<button class="chip" data-v="${o.value}" aria-pressed="${o.value === v}">${o.label}</button>`).join('') + '</div></div>';
      }
      return `<div class="ctl"><label for="${id}">${p.label}</label><select id="${id}" data-k="${p.key}">` + p.options.map((o) => `<option value="${o.value}" ${o.value === v ? 'selected' : ''}>${o.label}</option>`).join('') + '</select></div>';
    }).join('');
    $('controls').innerHTML = html || '<p class="muted">This style has no settings. Try a new variation.</p>';
  }
  function onControl(e) {
    const el = e.target;
    const g = S.gen;
    let key = el.dataset.k, val;
    if (el.type === 'range') { val = parseFloat(el.value); const p = g.params.find((p) => p.key === key); const o = $('o-' + key); if (o) o.textContent = fmt(p, val); }
    else if (el.type === 'checkbox') val = el.checked;
    else if (el.tagName === 'SELECT') val = el.value;
    else {
      const b = el.closest('[data-v]'); if (!b) return;
      const wrap = b.parentElement; key = wrap.dataset.k; val = b.dataset.v;
      const p = g.params.find((p) => p.key === key);
      if (p && p.options && typeof p.options[0].value === 'number') val = parseFloat(val);
      wrap.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    }
    if (key === undefined) return;
    S.params[key] = val;
    scheduleRender(el.type === 'range' && e.type === 'input' ? 140 : 0, true);
  }

  function syncLock() {
    const phone = S.format === 'phone' || (S.format === 'screen' && screen.height > screen.width);
    $('lockWrap').hidden = !phone;
    const on = phone && $('lockToggle').checked;
    $('frame').classList.toggle('lockon', on);
    if (on) {
      const d = new Date();
      $('lkTime').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
      $('lkDate').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    }
  }
  function buildSizeControls() {
    $('formats').innerHTML = FORMATS.map((f) => `<button class="chip" data-v="${f.id}" aria-pressed="${f.id === S.format}">${f.label}</button>`).join('');
    $('qualities').innerHTML = QUALITIES.map((q) => `<button class="chip" data-v="${q.id}" aria-pressed="${q.id === S.quality}">${q.label}</button>`).join('');
    const canVideo = !!(S.gen && S.gen.animated && window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
    if (S.filetype === 'video' && !canVideo) S.filetype = 'png';
    $('filetypes').innerHTML = FILETYPES.filter((q) => q.id !== 'video' || canVideo).map((q) => `<button class="chip" data-v="${q.id}" aria-pressed="${q.id === S.filetype}">${q.label}</button>`).join('');
    let [w, h] = exportDims();
    if (S.filetype === 'video') { const k = Math.min(1, VIDEO_MAX / Math.max(w, h)); w = Math.round(w * k / 2) * 2; h = Math.round(h * k / 2) * 2; }
    syncLock();
    $('dims').textContent = `Download size: ${w.toLocaleString()} × ${h.toLocaleString()} px` + (S.filetype === 'png' ? ' · PNG (best quality)' : S.filetype === 'jpg' ? ' · JPG (smaller file)' : ` · ${VIDEO_SECONDS}-second video`);
  }
  function bindSizeControls() {
    $('formats').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.format = b.dataset.v; store.set('format', S.format); buildSizeControls(); layoutFrame(); scheduleRender(0, true); };
    $('qualities').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.quality = b.dataset.v; store.set('quality', S.quality); buildSizeControls(); };
    $('filetypes').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.filetype = b.dataset.v; store.set('filetype', S.filetype); buildSizeControls(); };
  }
  function syncFx() {
    if (!S.fx.effect) S.fx.effect = 'none';
    if (S.fx.effectAmt === undefined) S.fx.effectAmt = 0.5;
    $('effects').innerHTML = A.effectList.map((e) => `<button class="chip" data-v="${e.id}" aria-pressed="${e.id === S.fx.effect}">${e.label}</button>`).join('');
    $('effAmtWrap').hidden = S.fx.effect === 'none';
    $('fxAmt').value = S.fx.effectAmt; $('oAmt').textContent = Math.round(S.fx.effectAmt * 100) + '%';
    $('fxGrain').value = S.fx.grain; $('fxVig').value = S.fx.vignette;
    if ($('txt').value !== (S.fx.text || '')) $('txt').value = S.fx.text || '';
    const chipsFor = (id, key, opts, def) => { $(id).innerHTML = opts.map(([v, l]) => `<button class="chip" data-v="${v}" aria-pressed="${(S.fx[key] || def) === v}">${l}</button>`).join(''); };
    chipsFor('txtFont', 'textFont', [['serif', 'Serif'], ['sans', 'Sans'], ['script', 'Script'], ['display', 'Bold'], ['mono', 'Mono']], 'serif');
    chipsFor('txtPos', 'textPos', [['top', 'Top'], ['center', 'Center'], ['bottom', 'Bottom'], ['lock', 'Under clock']], 'center');
    chipsFor('txtColor', 'textColor', [['light', 'Light'], ['dark', 'Dark']], 'light');
    $('txtSize').value = S.fx.textSize || 0.06; $('oTxtSize').textContent = Math.round((S.fx.textSize || 0.06) * 1000) / 10 + '%';
    const pm = (v) => (v > 0 ? '+' : '') + Math.round(v * 100) + '%';
    for (const [k, id] of [['glow', 'Glow'], ['bright', 'Bright'], ['contrast', 'Contrast'], ['sat', 'Sat'], ['warm', 'Warm']]) {
      const v = S.fx[k] || 0; $('fx' + id).value = v; $('o' + id).textContent = k === 'glow' ? Math.round(v * 100) + '%' : pm(v);
    }
    $('oGrain').textContent = Math.round(S.fx.grain * 100) + '%';
    $('oVig').textContent = Math.round(S.fx.vignette * 100) + '%';
  }

  /* ---------- preview rendering ---------- */
  const view = $('view');
  let busy = false, token = 0, renderTimer = null;
  const stacked = () => window.innerWidth <= 900 || (window.innerWidth <= 1180 && window.innerHeight > window.innerWidth);
  function previewDims() {
    const st = $('stage');
    if (stacked()) { // stage hugs the picture instead of leaving bands
      const want = Math.min(window.innerHeight * 0.72, 900, (st.clientWidth - 24) / aspect() + 24);
      st.style.height = Math.max(160, Math.round(want)) + 'px';
    } else st.style.height = '';
    const pad = window.innerWidth <= 900 || (window.innerWidth <= 1180 && window.innerHeight > window.innerWidth) ? 24 : 44;
    const availW = st.clientWidth - pad, availH = st.clientHeight - pad;
    const a = aspect();
    let cw = availW, ch = cw / a;
    if (ch > availH) { ch = availH; cw = ch * a; }
    return [Math.max(40, Math.floor(cw)), Math.max(40, Math.floor(ch))];
  }
  function layoutFrame() {
    const [cw, ch] = previewDims();
    $('frame').style.width = cw + 'px';
    $('frame').style.height = ch + 'px';
    return [cw, ch];
  }
  function scheduleRender(delay = 0, record = false) {
    clearTimeout(renderTimer);
    if (liveOn) { updateHash(); return; }
    renderTimer = setTimeout(() => renderPreview(record), delay);
  }
  function setProgress(fr) { $('bar').style.width = Math.round(fr * 100) + '%'; }

  async function renderPreview(record) {
    const my = ++token;
    const [cw, ch] = layoutFrame();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
    const cap = 2000;
    if (Math.max(pw, ph) > cap) { const k = cap / Math.max(pw, ph); pw = Math.round(pw * k); ph = Math.round(ph * k); }
    // Preview is a scaled-down render; keep effects like grain proportional
    const gen = S.gen;
    $('frame').classList.add('busy'); busy = true; setProgress(0.03);
    $('err').classList.remove('on');
    updateHash();
    const t0 = performance.now();
    try {
      const slow = (timings[gen.id] || 0) > 450;
      if (slow) {
        const k = 0.34;
        const quick = await A.render({ gen, seed: S.seed, params: S.params, fx: {}, w: Math.max(32, Math.round(pw * k)), h: Math.max(32, Math.round(ph * k)), isCancelled: () => my !== token });
        if (my !== token) return;
        if (quick) {
          view.width = pw; view.height = ph;
          const c = view.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(quick, 0, 0, pw, ph);
        }
      }
      const out = await A.render({ gen, seed: S.seed, params: S.params, fx: S.fx, w: pw, h: ph, isCancelled: () => my !== token, onProgress: (f) => my === token && setProgress(0.05 + f * 0.95) });
      if (my !== token || !out) return;
      view.width = pw; view.height = ph;
      view.getContext('2d').drawImage(out, 0, 0);
      const dt = performance.now() - t0;
      timings[gen.id] = slow ? dt * 0.7 : dt; store.set('timings', timings);
      if (record) pushHistory(out);
      else updateHistoryThumb(out);
    } catch (e) {
      console.error(e);
      if (my === token) { $('err').textContent = 'Something went wrong painting this style: ' + e.message.split('\n')[0]; $('err').classList.add('on'); }
    } finally {
      if (my === token) { $('frame').classList.remove('busy'); busy = false; setProgress(1); }
    }
  }

  /* ---------- live animation ---------- */
  let liveOn = false, liveT0 = 0, liveBusy = false, liveCanvas = null;
  function syncLiveButton() {
    const can = !!(S.gen && S.gen.animated && GL_OK);
    $('btnLive').hidden = !can;
    if (!can && liveOn) setLive(false);
    $('btnLive').setAttribute('aria-pressed', String(liveOn));
    $('frame').classList.toggle('live', liveOn);
  }
  function setLive(on) {
    liveOn = on;
    syncLiveButton();
    if (on) { liveT0 = performance.now(); requestAnimationFrame(liveFrame); }
    else scheduleRender(0);
  }
  async function liveFrame() {
    if (!liveOn) return;
    if (!liveBusy && !busy && !document.hidden) {
      liveBusy = true;
      try {
        const [cw, ch] = layoutFrame();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        // render a little smaller than the screen to keep it smooth, then scale up
        const k = Math.min(1, 900 / Math.max(cw * dpr, ch * dpr));
        const lw = Math.max(64, Math.round(cw * dpr * k)), lh = Math.max(64, Math.round(ch * dpr * k));
        liveCanvas = liveCanvas || document.createElement('canvas');
        const fx = Object.assign({}, S.fx, { effect: 'none' });
        const out = await A.render({ gen: S.gen, seed: S.seed, params: S.params, fx, w: lw, h: lh, canvas: liveCanvas, time: (performance.now() - liveT0) / 1000 });
        if (out && liveOn) {
          const pw = Math.round(cw * dpr), ph = Math.round(ch * dpr);
          if (view.width !== pw || view.height !== ph) { view.width = pw; view.height = ph; }
          const c = view.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(out, 0, 0, pw, ph);
        }
      } catch (e) { console.warn(e); setLive(false); }
      liveBusy = false;
    }
    if (liveOn) requestAnimationFrame(liveFrame);
  }

  /* ---------- history ---------- */
  function snapshot(cv) {
    const c = document.createElement('canvas');
    const k = 180 / Math.max(cv.width, cv.height);
    c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  }
  function stateEntry(thumb) { return { gen: S.gen.id, seed: S.seed, params: Object.assign({}, S.params), fx: Object.assign({}, S.fx), thumb }; }
  function pushHistory(cv) {
    const entry = stateEntry(snapshot(cv));
    const cur = S.history[S.hIndex];
    if (cur && cur.gen === entry.gen && cur.seed === entry.seed) { S.history[S.hIndex] = entry; }
    else {
      S.history.push(entry);
      if (S.history.length > 60) S.history.shift();
      S.hIndex = S.history.length - 1;
    }
    renderHistory();
    saveHistory();
  }
  let histSaveT;
  function saveHistory() {
    clearTimeout(histSaveT);
    histSaveT = setTimeout(() => { store.set('history', S.history.slice(-24)); }, 800);
  }
  function updateHistoryThumb(cv) {
    const cur = S.history[S.hIndex];
    if (cur && cur.gen === S.gen.id && cur.seed === S.seed) { cur.thumb = snapshot(cv); cur.params = Object.assign({}, S.params); cur.fx = Object.assign({}, S.fx); renderHistory(); }
  }
  function renderHistory() {
    const el = $('history');
    if (!S.history.length) { el.innerHTML = '<span class="empty">Your recent creations will appear here.</span>'; return; }
    el.innerHTML = S.history.map((h, i) => `<button data-i="${i}" class="${i === S.hIndex ? 'cur' : ''}" style="background-image:url(${h.thumb})" title="${A.byId(h.gen).name} · ${h.seed}" aria-label="Recent: ${A.byId(h.gen).name}"></button>`).join('');
    const cur = el.querySelector('.cur'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    $('btnBack').disabled = S.hIndex <= 0; $('btnNext').disabled = S.hIndex >= S.history.length - 1;
    syncFavButton();
  }
  function loadEntry(e, record) {
    const g = A.byId(e.gen); if (!g) return;
    S.gen = g; S.seed = e.seed; S.params = A.resolveParams(g, e.params); if (e.fx) S.fx = Object.assign({}, e.fx);
    if (S.cat !== g.category) { S.cat = g.category; buildTabs(); buildCards(); }
    markCards(); buildControls(); syncFx(); $('seed').value = S.seed;
    scheduleRender(0, record);
  }
  function goHistory(d) {
    const i = S.hIndex + d;
    if (i < 0 || i >= S.history.length) return;
    S.hIndex = i; renderHistory(); loadEntry(S.history[i], false);
  }

  /* ---------- favorites ---------- */
  function favKey(e) { return e.gen + ':' + e.seed + ':' + JSON.stringify(e.params); }
  function isFav() { if (!S.gen) return false; const k = favKey(stateEntry('')); return S.favs.some((f) => favKey(f) === k); }
  function syncFavButton() { $('btnFav').setAttribute('aria-pressed', String(isFav())); $('favCount').textContent = S.favs.length; }
  function toggleFav() {
    const e = stateEntry(snapshot(view));
    const k = favKey(e);
    const i = S.favs.findIndex((f) => favKey(f) === k);
    if (i >= 0) { S.favs.splice(i, 1); toast('Removed from favorites'); }
    else { S.favs.unshift(e); toast('Saved to favorites'); }
    if (!store.set('favs', S.favs)) toast('Could not save: browser storage is full or blocked');
    syncFavButton();
  }
  function favCodeOf(favs) {
    const slim = favs.map((f) => [f.gen, f.seed, f.params, f.fx ? { effect: f.fx.effect, effectAmt: f.fx.effectAmt, grain: f.fx.grain, vignette: f.fx.vignette, glow: f.fx.glow, text: f.fx.text } : null]);
    return 'AETHER1:' + btoa(unescape(encodeURIComponent(JSON.stringify(slim))));
  }
  async function importFavs(code) {
    try {
      const m = /AETHER1:([A-Za-z0-9+/=]+)/.exec(code.trim());
      if (!m) throw new Error('no code');
      const list = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      let added = 0;
      for (const [gen, seed, params, fx] of list) {
        const g = A.byId(gen); if (!g) continue;
        const e = { gen, seed: String(seed).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24), params: A.resolveParams(g, params || {}), fx: Object.assign({ grain: 0.15, vignette: 0.2 }, fx || {}) };
        if (S.favs.some((f) => favKey(f) === favKey(e))) continue;
        const cv = await A.render({ gen: g, seed: e.seed, params: e.params, fx: e.fx, w: 240, h: 150 });
        e.thumb = cv.toDataURL('image/jpeg', 0.8);
        S.favs.push(e); added++;
      }
      store.set('favs', S.favs); syncFavButton(); openGallery();
      toast(added ? `Imported ${added} favorite${added > 1 ? 's' : ''}` : 'Nothing new to import');
    } catch (err) { toast('That code could not be read. Copy the whole code, starting with AETHER1:'); }
  }
  $('favCopy').onclick = async () => { const c = $('favCode').value; try { await navigator.clipboard.writeText(c); toast('Code copied'); } catch (e) { $('favCode').select(); toast('Select the code and copy it'); } };
  $('favImport').onclick = () => importFavs($('favCode').value);
  function openGallery() {
    const gal = $('gal');
    $('favCode').value = S.favs.length ? favCodeOf(S.favs) : '';
    $('galEmpty').style.display = S.favs.length ? 'none' : '';
    gal.innerHTML = S.favs.map((f, i) => `<figure><img src="${f.thumb}" data-i="${i}" alt="${A.byId(f.gen) ? A.byId(f.gen).name : ''}"><figcaption><span>${A.byId(f.gen) ? A.byId(f.gen).name : f.gen}</span><button data-del="${i}" aria-label="Remove">Remove</button></figcaption></figure>`).join('');
    $('dlgGallery').showModal();
  }
  $('gal').onclick = (e) => {
    const img = e.target.closest('img[data-i]');
    if (img) { $('dlgGallery').close(); loadEntry(S.favs[+img.dataset.i], true); return; }
    const del = e.target.closest('[data-del]');
    if (del) { S.favs.splice(+del.dataset.del, 1); store.set('favs', S.favs); syncFavButton(); openGallery(); }
  };

  /* ---------- selection ---------- */
  function selectGen(id, { newSeed = false, params = null, seed = null } = {}) {
    const g = A.byId(id) || A.generators[0];
    const changed = !S.gen || S.gen.id !== g.id;
    S.gen = g;
    if (seed) S.seed = seed; else if (newSeed) S.seed = A.newSeed();
    S.params = A.resolveParams(g, params || (changed ? {} : S.params));
    if (changed) S.fx = Object.assign({ grain: 0.15, vignette: 0.2, glow: 0 }, g.fx || {}, { effect: S.fx.effect || 'none', effectAmt: S.fx.effectAmt === undefined ? 0.5 : S.fx.effectAmt, bright: S.fx.bright || 0, contrast: S.fx.contrast || 0, sat: S.fx.sat || 0, warm: S.fx.warm || 0, text: S.fx.text || '', textFont: S.fx.textFont, textPos: S.fx.textPos, textSize: S.fx.textSize, textColor: S.fx.textColor });
    if (S.cat !== g.category) { S.cat = g.category; buildTabs(); buildCards(); }
    markCards(); buildControls(); syncFx(); syncLiveButton(); buildSizeControls();
    $('seed').value = S.seed;
    scheduleRender(0, true);
  }
  const COLOR_KEYS = ['palette', 'colors', 'look', 'set', 'pal', 'sky', 'time', 'paper', 'sand'];
  function colorParam(g) {
    for (const k of COLOR_KEYS) { const p = (g.params || []).find((q) => q.key === k && q.type === 'select'); if (p) return p; }
    return null;
  }
  function shuffleColors() {
    const p = colorParam(S.gen);
    if (!p) { toast('This style has no color choices — try the color sliders under Finish.'); return; }
    const opts = p.options.filter((o) => o.value !== 'auto' && o.value !== S.params[p.key]);
    const r = A.rng(A.newSeed());
    const o = r.pick(opts);
    S.params[p.key] = o.value;
    buildControls();
    scheduleRender(0, true);
    toast('Colors: ' + o.label);
  }
  function remix() {
    const r = A.rng(A.newSeed());
    S.params = A.randomParams(S.gen, r);
    buildControls();
    scheduleRender(0, true);
    toast('Remixed the settings');
  }
  function newVariation() { S.seed = A.newSeed(); $('seed').value = S.seed; scheduleRender(0, true); }

  /* ---------- options grid: render several seeds small and let the person pick ---------- */
  let optToken = 0;
  async function showOptions() {
    const dlg = $('dlgOptions');
    if (!dlg.open) dlg.showModal();
    const my = ++optToken;
    const [ew, eh] = exportDims();
    const grid = $('optGrid');
    grid.style.setProperty('--ar', ew + '/' + eh);
    const n = 8;
    const seeds = Array.from({ length: n }, () => A.newSeed());
    grid.innerHTML = seeds.map((sd) => `<button class="loading" data-seed="${sd}" aria-label="Use this variation"></button>`).join('');
    const k = 360 / Math.max(ew, eh);
    const w = Math.round(ew * k), h = Math.round(eh * k);
    for (const sd of seeds) {
      if (my !== optToken || !dlg.open) return;
      while (busy) await new Promise((r) => setTimeout(r, 120));
      try {
        const cv = await A.render({ gen: S.gen, seed: sd, params: S.params, fx: S.fx, w, h, isCancelled: () => my !== optToken || !dlg.open });
        const btn = grid.querySelector(`[data-seed="${sd}"]`);
        if (cv && btn) { btn.classList.remove('loading'); btn.appendChild(cv); }
      } catch (e) { console.warn(e); }
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  $('optGrid').onclick = (e) => {
    const b = e.target.closest('[data-seed]'); if (!b) return;
    optToken++;
    $('dlgOptions').close();
    S.seed = b.dataset.seed; $('seed').value = S.seed; scheduleRender(0, true);
  };
  $('optMore').onclick = showOptions;
  $('dlgOptions').addEventListener('close', () => { optToken++; });
  function surprise() {
    const r = A.rng(A.newSeed());
    const g = r.pick(A.generators.filter((g) => GL_OK || !g.gl));
    S.fx.effect = r.chance(0.15) ? r.pick(A.effectList.slice(1)).id : 'none';
    S.fx.effectAmt = +r.range(0.25, 0.75).toFixed(2);
    selectGen(g.id, { newSeed: true, params: A.randomParams(g, r) });
  }
  /* settings packed into the link: 2 base-36 digits per slider step, 1 per choice or switch */
  function encodeParams(g, params) {
    let out = '';
    for (const p of g.params || []) {
      const v = params[p.key];
      if (p.type === 'range') { const n = Math.max(0, Math.min(1295, Math.round((v - p.min) / (p.step || 0.01)))); out += n.toString(36).padStart(2, '0'); }
      else if (p.type === 'select') { const i = Math.max(0, p.options.findIndex((o) => o.value === v)); out += Math.min(35, i).toString(36); }
      else if (p.type === 'toggle') out += v ? '1' : '0';
    }
    return out;
  }
  function decodeParams(g, code) {
    const out = {}; let i = 0;
    for (const p of g.params || []) {
      if (i >= code.length) break;
      if (p.type === 'range') { const n = parseInt(code.substr(i, 2), 36); i += 2; if (!isNaN(n)) out[p.key] = +Math.min(p.max, p.min + n * (p.step || 0.01)).toFixed(4); }
      else if (p.type === 'select') { const n = parseInt(code[i], 36); i += 1; if (p.options[n]) out[p.key] = p.options[n].value; }
      else if (p.type === 'toggle') { out[p.key] = code[i] === '1'; i += 1; }
    }
    return out;
  }
  function shareHash() {
    const def = A.resolveParams(S.gen, {});
    const same = (S.gen.params || []).every((p) => def[p.key] === S.params[p.key]);
    return S.gen.id + '-' + S.seed + (same ? '' : '-' + encodeParams(S.gen, S.params));
  }
  function updateHash() {
    try { history.replaceState(null, '', '#' + shareHash()); } catch (e) { /* sandboxed */ }
  }

  /* ---------- export / download ---------- */
  let downloadsCap = null;
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('downloads').then((d) => { downloadsCap = d; }).catch(() => {});
  }
  let exportCancel = false;
  // iPhone and iPad browsers cannot make canvases much larger than ~16.7 million pixels
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  async function recordVideo() {
    let [w, h] = exportDims();
    const k = Math.min(1, VIDEO_MAX / Math.max(w, h)); w = Math.round(w * k / 2) * 2; h = Math.round(h * k / 2) * 2;
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mime = types.find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) { toast('This browser cannot record video.'); return; }
    const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
    const dlg = $('dlgExport');
    exportCancel = false;
    $('expTitle').textContent = `Recording a ${VIDEO_SECONDS}-second video…`;
    $('expMsg').textContent = `${w} × ${h}. Keep this tab in front while it records.`;
    $('expBar').style.width = '0%';
    dlg.showModal();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const stream = cv.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(w * h * 30 * 0.12) });
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start(250);
    const fx = Object.assign({}, S.fx, { effect: 'none' });
    const t0 = performance.now();
    try {
      for (;;) {
        const el = (performance.now() - t0) / 1000;
        if (el >= VIDEO_SECONDS || exportCancel) break;
        await A.render({ gen: S.gen, seed: S.seed, params: S.params, fx, w, h, canvas: cv, time: el });
        if (track.requestFrame) track.requestFrame();
        $('expBar').style.width = Math.round((el / VIDEO_SECONDS) * 100) + '%';
        const spent = performance.now() - t0 - el * 1000;
        await new Promise((r) => setTimeout(r, Math.max(0, 33 - spent)));
      }
    } finally {
      rec.stop();
      await stopped;
      dlg.close();
    }
    if (exportCancel) return;
    const blob = new Blob(chunks, { type: mime.split(';')[0] });
    await saveBlob(blob, `aether-${S.gen.id}-${S.seed}-${w}x${h}.${ext}`);
  }
  /* ---------- matching set: same artwork for desktop, phone and tablet ---------- */
  async function downloadSet() {
    const q = QUALITIES.find((q) => q.id === S.quality);
    const long = Math.min(q.long, IOS ? 3840 : 7680);
    const sizes = [['desktop', 16, 9], ['phone', 9, 19.5], ['tablet', 4, 3]].map(([n, a, b]) => {
      let w = a >= b ? long : Math.round((long * a) / b), h = a >= b ? Math.round((long * b) / a) : long;
      const LIMIT = IOS ? 16.7e6 : 140e6;
      if (w * h > LIMIT) { const k = Math.sqrt(LIMIT / (w * h)) * 0.98; w = Math.floor(w * k); h = Math.floor(h * k); }
      return [n, w, h];
    });
    const dlg = $('dlgExport');
    exportCancel = false;
    $('expTitle').textContent = 'Painting a matching set…';
    $('expBar').style.width = '2%';
    dlg.showModal();
    const files = [];
    const type = S.filetype === 'jpg' ? 'image/jpeg' : 'image/png', ext = S.filetype === 'jpg' ? 'jpg' : 'png';
    try {
      for (let i = 0; i < sizes.length; i++) {
        const [n, w, h] = sizes[i];
        $('expMsg').textContent = `${n[0].toUpperCase() + n.slice(1)}: ${w.toLocaleString()} × ${h.toLocaleString()} (${i + 1} of ${sizes.length})`;
        const fx = Object.assign({}, S.fx); if (fx.effect === undefined) fx.effect = 'none';
        const cv = await A.render({ gen: S.gen, seed: S.seed, params: S.params, fx, w, h, isCancelled: () => exportCancel, onProgress: (f) => { $('expBar').style.width = Math.round(((i + f * 0.9) / sizes.length) * 100) + '%'; } });
        if (!cv || exportCancel) { dlg.close(); return; }
        const blob = await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Could not encode the picture'))), type, 0.95));
        files.push({ name: `aether-${S.gen.id}-${S.seed}-${n}-${w}x${h}.${ext}`, data: new Uint8Array(await blob.arrayBuffer()) });
        cv.width = cv.height = 1;
      }
      dlg.close();
      const zip = A.makeZip(files);
      await saveBlob(zip, `aether-${S.gen.id}-${S.seed}-set.zip`);
    } catch (e) { console.error(e); dlg.close(); toast('Could not make the set: ' + e.message, 6000); }
  }
  $('btnSet').onclick = () => { if (liveOn) setLive(false); downloadSet(); };

  let capNote = '';
  async function download() {
    if (S.filetype === 'video') { if (liveOn) setLive(false); return recordVideo(); }
    let [w, h] = exportDims();
    const LIMIT = IOS ? 16.7e6 : 140e6;
    if (w * h > LIMIT) {
      const k = Math.sqrt(LIMIT / (w * h)) * 0.98;
      w = Math.floor(w * k); h = Math.floor(h * k);
      capNote = ` (the largest size this device can make)`;
    } else capNote = '';
    const dlg = $('dlgExport');
    exportCancel = false;
    $('expTitle').textContent = `Painting ${w.toLocaleString()} × ${h.toLocaleString()}…`;
    $('expMsg').textContent = w * h > 20e6 ? 'Very large picture — this can take a while. Keep this tab open.' : 'This takes a few seconds.';
    $('expBar').style.width = '2%';
    dlg.showModal();
    await new Promise((r) => setTimeout(r, 50));
    try {
      const cv = await A.render({ gen: S.gen, seed: S.seed, params: S.params, fx: S.fx, w, h, isCancelled: () => exportCancel, onProgress: (f) => { $('expBar').style.width = Math.round(4 + f * 86) + '%'; } });
      if (!cv || exportCancel) { dlg.close(); return; }
      $('expMsg').textContent = 'Saving the file…'; $('expBar').style.width = '94%';
      await new Promise((r) => setTimeout(r, 30));
      const type = S.filetype === 'jpg' ? 'image/jpeg' : 'image/png';
      const blob = await new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('This device could not encode such a large picture. Try a smaller quality.'))), type, 0.95));
      $('expBar').style.width = '100%';
      dlg.close();
      const name = `aether-${S.gen.id}-${S.seed}-${w}x${h}.${S.filetype}`;
      await saveBlob(blob, name, cv);
    } catch (e) {
      console.error(e);
      dlg.close();
      toast('Could not create the picture: ' + e.message.split('\n')[0], 6000);
    }
  }
  async function saveBlob(blob, name, cv) {
    if (downloadsCap) {
      try { await downloadsCap.save({ filename: name, data: blob }); toast('Saved ' + name + capNote, capNote ? 6000 : 2600); return; }
      catch (e) {
        if (e && e.code === 'declined') { toast('Download cancelled'); return; }
        if (e && e.code === 'rate_limited') { toast('Another save is still open — try again in a moment'); return; }
        // fall through to a viewer the person can save from
        showImage(blob);
        return;
      }
    }
    if (window.claude && !downloadsCap) { showImage(blob); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 8000);
    toast('Downloading ' + name + capNote, capNote ? 6000 : 2600);
  }
  function showImage(blob) {
    const url = URL.createObjectURL(blob);
    const isVid = /^video\//.test(blob.type);
    $('viewImg').hidden = isVid; $('viewVid').hidden = !isVid;
    if (isVid) { $('viewVid').src = url; $('viewVid').play().catch(() => {}); } else $('viewImg').src = url;
    $('dlgView').showModal();
  }
  $('expCancel').onclick = () => { exportCancel = true; $('dlgExport').close(); };

  /* ---------- events ---------- */
  $('controls').addEventListener('input', onControl);
  $('controls').addEventListener('change', (e) => { if (e.target.type === 'range') onControl(e); });
  $('controls').addEventListener('click', (e) => { if (e.target.closest('[data-v]')) onControl(e); });
  $('btnReset').onclick = () => { S.params = A.resolveParams(S.gen, {}); S.fx = Object.assign({ grain: 0.15, vignette: 0.2, effect: 'none', effectAmt: 0.5, glow: 0, bright: 0, contrast: 0, sat: 0, warm: 0 }, S.gen.fx || {}); buildControls(); syncFx(); scheduleRender(0, true); };
  $('effects').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.fx.effect = b.dataset.v; syncFx(); scheduleRender(0, true); };
  $('fxAmt').oninput = (e) => { S.fx.effectAmt = +e.target.value; $('oAmt').textContent = Math.round(S.fx.effectAmt * 100) + '%'; scheduleRender(250); };
  for (const [k, id] of [['glow', 'Glow'], ['bright', 'Bright'], ['contrast', 'Contrast'], ['sat', 'Sat'], ['warm', 'Warm']]) {
    $('fx' + id).oninput = (e) => { S.fx[k] = +e.target.value; syncFx(); scheduleRender(160); };
    $('fx' + id).ondblclick = () => { S.fx[k] = 0; syncFx(); scheduleRender(0); };
  }
  $('txt').oninput = (e) => { S.fx.text = e.target.value; scheduleRender(300); };
  for (const [id, key] of [['txtFont', 'textFont'], ['txtPos', 'textPos'], ['txtColor', 'textColor']]) {
    $(id).onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; S.fx[key] = b.dataset.v; syncFx(); scheduleRender(0); };
  }
  $('txtSize').oninput = (e) => { S.fx.textSize = +e.target.value; $('oTxtSize').textContent = Math.round(S.fx.textSize * 1000) / 10 + '%'; scheduleRender(150); };
  $('fxGrain').oninput = (e) => { S.fx.grain = +e.target.value; syncFx(); scheduleRender(140); };
  $('fxVig').oninput = (e) => { S.fx.vignette = +e.target.value; syncFx(); scheduleRender(140); };
  $('btnNew').onclick = newVariation;
  $('btnSurprise').onclick = surprise;
  $('btnOptions').onclick = showOptions;
  $('btnColors').onclick = shuffleColors;
  $('btnRemix').onclick = remix;
  $('lockToggle').onchange = () => { store.set('lock', $('lockToggle').checked); syncLock(); };
  $('lockToggle').checked = !!store.get('lock', false);
  $('btnLive').onclick = () => setLive(!liveOn);
  $('btnDownload').onclick = download;
  $('btnFav').onclick = toggleFav;
  $('btnBack').onclick = () => goHistory(-1);
  $('btnNext').onclick = () => goHistory(1);
  $('btnGallery').onclick = openGallery;
  $('btnHelp').onclick = () => $('dlgHelp').showModal();
  $('history').onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; S.hIndex = +b.dataset.i; renderHistory(); loadEntry(S.history[S.hIndex], false); };
  $('seed').onchange = (e) => { const v = e.target.value.trim().replace(/[^a-zA-Z0-9]/g, '').slice(0, 24); if (v) { S.seed = v; e.target.value = v; scheduleRender(0, true); } };
  $('btnCopy').onclick = async () => {
    const link = location.href.split('#')[0] + '#' + shareHash();
    try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { $('seed').select(); toast('Copy the code: ' + S.seed); }
  };
  document.querySelectorAll('dialog [data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d && d.id !== 'dlgExport') d.close(); }));
  view.addEventListener('dblclick', () => fullView());
  function fullView() { view.toBlob((b) => b && showImage(b), 'image/png'); }
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input:not([type=range]):not([type=checkbox]), select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (showOn) { if (e.key === 'Escape') stopShow(); else if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); clearTimeout(showTimer); showNext(); } return; }
    if (document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'n') { e.preventDefault(); newVariation(); }
    else if (k === 's' || k === 'r') surprise();
    else if (k === 'o') showOptions();
    else if (k === 'c') shuffleColors();
    else if (k === 'm') remix();
    else if (k === 'l' && S.gen.animated) setLive(!liveOn);
    else if (k === 'd') download();
    else if (k === 'f') toggleFav();
    else if (k === 'g') openGallery();
    else if (k === 'p') startShow();
    else if (k === 'i') { openIdeas(); drawPotd(); }
    else if (k === 'v') fullView();
    else if (k === '?' || k === 'h') $('dlgHelp').showModal();
    else if (e.key === 'ArrowLeft' && !e.target.matches('input')) goHistory(-1);
    else if (e.key === 'ArrowRight' && !e.target.matches('input')) goHistory(1);
  });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { layoutFrame(); scheduleRender(0); }, 200); });

  /* ---------- inspiration: curated looks ---------- */
  const CURATED = [
    ['alpine', 'p2', {}], ['nebula', 'r8', {}], ['planet', 'm4', { rings: 'yes' }], ['aurora', 'q7', {}], ['moon', 'd4', {}], ['blossom', 'a1', {}],
    ['alpine', 'p8', {}], ['milkyway', 'q7', { ground: 'tree' }], ['underwater', 't1', { look: 'Deep blue' }], ['ink', 'a1', {}], ['cabin', 'cb1', { look: 'Moonlit' }], ['storm', 'b2', {}],
    ['ocean', 's9', {}], ['dunes', 'k2', {}], ['blackhole', 'a1', {}], ['synthwave', 'b2', {}], ['blobs', 'bl5', { mat: 'pearl' }], ['fractal', 'q7', {}],
  ];
  let ideaToken = 0;
  async function openIdeas() {
    const dlg = $('dlgIdeas'); if (!dlg.open) dlg.showModal();
    const my = ++ideaToken;
    const list = CURATED.filter(([id]) => GL_OK || !A.byId(id).gl);
    const grid = $('ideaGrid');
    grid.style.setProperty('--ar', '16/9');
    grid.innerHTML = list.map(([id, sd], i) => `<button class="loading" data-i="${i}" aria-label="${A.byId(id).name}" title="${A.byId(id).name}"></button>`).join('');
    for (let i = 0; i < list.length; i++) {
      if (my !== ideaToken || !dlg.open) return;
      while (busy) await new Promise((r) => setTimeout(r, 120));
      const [id, sd, prm] = list[i];
      const g = A.byId(id);
      try {
        const cv = await A.render({ gen: g, seed: sd, params: prm, fx: Object.assign({ grain: 0.12, vignette: 0.2 }, g.fx || {}), w: 320, h: 180, isCancelled: () => my !== ideaToken || !dlg.open });
        const btn = grid.querySelector(`[data-i="${i}"]`);
        if (cv && btn) { btn.classList.remove('loading'); btn.appendChild(cv); }
      } catch (e) { console.warn(e); }
    }
    grid.onclick = (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const [id, sd, prm] = list[+b.dataset.i];
      ideaToken++; dlg.close();
      S.gen = null; S.fx.effect = 'none';
      selectGen(id, { seed: sd, params: prm });
    };
  }
  function pictureOfTheDay() {
    const d = new Date();
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const r = A.rng('potd-' + key);
    // styles that look good with any seed; a different one each day
    const reliable = ['nebula', 'galaxy', 'planet', 'blackhole', 'milkyway', 'moon', 'comet', 'alpine', 'aurora', 'ocean', 'layers', 'forest', 'beach', 'cabin', 'clouds', 'underwater', 'reef', 'volcano', 'storm', 'ink', 'blossom', 'city', 'starchart', 'synthwave', 'marble', 'fractal', 'bokeh', 'warp', 'geode', 'mandala', 'boho', 'dunes', 'hills'];
    const pool = reliable.map((id) => A.byId(id)).filter((g) => g && (GL_OK || !g.gl));
    const g = r.pick(pool);
    return { gen: g, seed: 'day' + key.replace(/-/g, ''), params: {} };
  }
  async function drawPotd() {
    const pd = pictureOfTheDay();
    $('potdName').textContent = pd.gen.name + ' · ' + new Date().toLocaleDateString([], { month: 'long', day: 'numeric' });
    $('potdImg').innerHTML = '';
    try {
      const cv = await A.render({ gen: pd.gen, seed: pd.seed, params: pd.params, fx: Object.assign({ grain: 0.12, vignette: 0.2 }, pd.gen.fx || {}), w: 480, h: 270 });
      if (cv) $('potdImg').appendChild(cv);
    } catch (e) { console.warn(e); }
    $('potd').onclick = () => { $('dlgIdeas').close(); S.gen = null; S.fx.effect = 'none'; selectGen(pd.gen.id, { seed: pd.seed, params: pd.params }); };
  }
  $('btnIdeas').onclick = () => { openIdeas(); drawPotd(); };
  $('filter').oninput = () => buildCards();
  $('dlgIdeas').addEventListener('close', () => { ideaToken++; });

  /* ---------- slideshow ---------- */
  let showOn = false, showTimer = null, showFront = 'showA', showTok = 0;
  async function showNext() {
    if (!showOn) return;
    const my = ++showTok;
    const what = $('showWhat').value;
    const r = A.rng(A.newSeed());
    let gen, seed = A.newSeed(), params = null, fx = null;
    if (what === 'fav' && S.favs.length) { const f = r.pick(S.favs); gen = A.byId(f.gen); seed = f.seed; params = f.params; fx = f.fx; }
    else {
      const pool = A.generators.filter((g) => (GL_OK || !g.gl) && (what === 'all' || what === 'fav' || g.category === what));
      gen = r.pick(pool); params = A.randomParams(gen, r);
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    const back = showFront === 'showA' ? 'showB' : 'showA';
    try {
      const cv = await A.render({ gen, seed, params, fx: fx || Object.assign({ grain: 0.12, vignette: 0.2 }, gen.fx || {}), w, h, canvas: $(back), isCancelled: () => !showOn || my !== showTok });
      if (!cv || !showOn || my !== showTok) return;
      $(back).style.opacity = 1; $(showFront).style.opacity = 0; showFront = back;
      $('showCap').textContent = gen.name;
    } catch (e) { console.warn(e); }
    clearTimeout(showTimer);
    showTimer = setTimeout(showNext, (+$('showEvery').value) * 1000);
  }
  function startShow() {
    if (liveOn) setLive(false);
    showOn = true; $('show').hidden = false;
    $('showA').style.opacity = 0; $('showB').style.opacity = 0; showFront = 'showA';
    const el = $('show');
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    showNext();
  }
  function stopShow() {
    showOn = false; showTok++; clearTimeout(showTimer); $('show').hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  $('btnShow').onclick = startShow;
  $('showExit').onclick = stopShow;
  $('show').addEventListener('click', (e) => { if (!e.target.closest('.show-ctl')) { clearTimeout(showTimer); showNext(); } });
  $('showWhat').onchange = () => { clearTimeout(showTimer); showNext(); };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && showOn) stopShow(); });
  let showMove;
  $('show').addEventListener('mousemove', () => { $('show').classList.add('ctl'); clearTimeout(showMove); showMove = setTimeout(() => $('show').classList.remove('ctl'), 2000); });

  /* ---------- describe your picture ---------- */
  const IDEAS = ['pink sunset over the ocean', 'snowy peaks above the clouds', 'neon city at night', 'oil painting of a galaxy', 'northern lights over a lake', 'cherry blossoms in the moonlight', 'golden desert dunes', 'black and gold marble', 'retro synthwave for my phone', 'total eclipse', 'pencil sketch of mountains', 'lavender fields'];
  function renderIdeas() {
    const r = A.rng(A.newSeed());
    $('ideas').innerHTML = r.shuffle(IDEAS).slice(0, 3).map((t) => `<button type="button" data-idea="${t}">${t}</button>`).join('');
  }
  function runDescribe(text) {
    text = text.trim(); if (!text) return;
    const r = A.rng(A.newSeed());
    const d = A.describe(text, r);
    if (!GL_OK && A.byId(d.gen).gl) { toast('That style needs 3D graphics, which this browser has turned off.'); return; }
    S.fx.effect = d.effect;
    if (d.format) { S.format = d.format; store.set('format', S.format); buildSizeControls(); layoutFrame(); }
    const g = A.byId(d.gen);
    S.cat = g.category; buildTabs(); buildCards();
    S.gen = null; // force a fresh selection so look defaults apply
    selectGen(d.gen, { newSeed: true, params: d.params });
    toast(d.matched ? `Painting “${text}” as ${g.name}` : `No exact match, so here is a ${g.name} to start from`);
  }
  $('askForm').onsubmit = (e) => { e.preventDefault(); runDescribe($('ask').value); $('ask').blur(); };
  $('ideas').onclick = (e) => { const b = e.target.closest('[data-idea]'); if (!b) return; $('ask').value = b.dataset.idea; runDescribe(b.dataset.idea); renderIdeas(); };

  /* ---------- start ---------- */
  S.history = S.history.filter((h) => A.byId(h.gen));
  S.hIndex = S.history.length - 1;
  function init() {
    if (!GL_OK) toast('3D graphics (WebGL2) are off in this browser, so some styles are unavailable. The art styles all work.', 8000);
    bindSizeControls(); buildSizeControls();
    let start = 'nebula', seed = null, params = null;
    const m = /^#([a-z0-9]+)-([a-zA-Z0-9]+)(?:-([a-z0-9]+))?$/.exec(location.hash);
    if (m && A.byId(m[1])) { start = m[1]; seed = m[2]; if (m[3]) params = decodeParams(A.byId(m[1]), m[3]); }
    else {
      // first look: one of the hand-picked pictures
      const pool = CURATED.slice(0, 12).filter(([id]) => GL_OK || !A.byId(id).gl);
      if (pool.length) { const c = pool[Math.floor(Math.random() * pool.length)]; start = c[0]; seed = c[1]; params = c[2]; }
    }
    if (!GL_OK && A.byId(start).gl) { start = 'ink'; seed = null; }
    S.cat = A.byId(start).category;
    buildTabs(); buildCards();
    selectGen(start, { newSeed: !seed, seed, params });
    syncFavButton();
    renderIdeas();
    setTimeout(makeThumbs, 400);
  }
  window.AetherApp = { S, selectGen, newVariation, surprise, download, exportDims, renderPreview };
  init();
})();
