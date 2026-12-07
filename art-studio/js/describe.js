/* Aether — turn a short description into a style, settings, effect and size (simple keyword matching, offline) */
(function () {
  'use strict';
  const A = window.Aether;
  const TAGS = {
    nebula: 'nebula nebulae cosmic gas cloud clouds hubble interstellar colorful-space cosmos deep-space',
    galaxy: 'galaxy galaxies spiral andromeda',
    planet: 'planet planets saturn jupiter rings ringed world earth exoplanet alien-world',
    blackhole: 'black-hole blackhole wormhole event-horizon gravity singularity accretion',
    milkyway: 'milky-way milkyway night-sky starry stars astrophotography camping stargazing',
    moon: 'moon lunar eclipse crescent full-moon moonrise',
    alpine: 'mountain mountains alps alpine peak peaks snow snowy lake valley glacier above-the-clouds summit 3d landscape',
    dunes: 'desert dunes dune sand sahara arabian',
    layers: 'layered layers ridges minimal-mountains misty-mountains silhouette hills-layers',
    aurora: 'aurora auroras northern-lights borealis arctic polar lapland iceland',
    ocean: 'ocean sea beach waves horizon seascape tropical',
    forest: 'forest forests trees woods pine pines fog foggy',
    flow: 'flow lines strings threads hair currents',
    watercolor: 'watercolor watercolour splash blot blots pigment',
    ink: 'ink chinese japanese zen brush shan-shui asian sumi-e',
    papercut: 'paper papercut paper-cut cutout origami craft',
    lowpoly: 'low-poly lowpoly polygon polygons triangles crystal faceted',
    glass: 'stained-glass stained cathedral church window rose-window',
    mandala: 'mandala mandalas ornament symmetric symmetry kaleidoscope',
    bauhaus: 'bauhaus geometric shapes modernist mid-century',
    aura: 'gradient gradients aura soft blur blurry pastel mesh',
    marble: 'marble stone agate liquid fluid malachite lapis',
    topo: 'topographic topography map contour contours',
    synthwave: 'synthwave retro 80s eighties vaporwave outrun neon-grid retrowave',
    silk: 'silk satin fabric cloth drapery folds',
    fractal: 'fractal fractals julia mandelbrot infinite psychedelic',
    circles: 'circles bubbles dots packing',
    bokeh: 'bokeh lights fairy-lights festive christmas holiday sparkle sparkles',
    blossom: 'cherry blossom blossoms sakura flowers flower spring branch plum',
    city: 'city skyline urban buildings skyscrapers downtown metropolis',
    hills: 'hills countryside tuscany fields farm meadow lavender-fields village rolling',
    storm: 'storm lightning thunder thunderstorm thunderbolt bolt stormy-sky',
    geode: 'geode agate amethyst crystal crystals gem gemstone quartz mineral',
    blobs: '3d shapes blob blobs glossy chrome metaballs spheres liquid-metal clay abstract-3d',
    cabin: 'cabin cozy winter snow snowy christmas-card village cottage snowfall hut',
    volcano: 'volcano volcanic lava eruption magma erupting',
    patterns: 'pattern patterns terrazzo truchet tiles tile herringbone polka seamless memphis scales repeat',
    beach: 'beach palm palms tropical island coast shore surf paradise maldives hawaii',
    starchart: 'star-chart starchart constellation constellations celestial astrology zodiac star-map map-of-the-stars astronomy vintage-map',
    boho: 'boho bohemian retro 70s seventies rainbow arches arch groovy earthy minimalist terracotta',
    clouds: 'clouds cloudy cloudscape sky dreamy pastel-sky cotton-candy heaven fluffy',
    alien: 'alien alien-world exoplanet sci-fi scifi other-world extraterrestrial twin-suns',
    comet: 'comet comets shooting-star meteor tail halley',
    neon: 'neon light-trails light-painting long-exposure glowing-lines laser lasers cyberpunk',
    zen: 'zen garden zen-garden raked sand stones rocks calm meditation tranquil',
    ridgelines: 'ridgeline ridgelines lines line-art waveform pulsar minimal-lines stacked-lines',
    reef: 'reef coral corals coral-reef anemone tropical-fish snorkel aquarium',
    warp: 'hyperspace warp light-speed lightspeed speed tunnel star-streaks',
    rain: 'rain rainy raindrops drops window glass wet',
    underwater: 'underwater undersea reef fish diving sea-floor',
  };
  const SYN = {
    pink: ['rose', 'sakura', 'pink', 'candy', 'peach', 'orchid', 'rose quartz'],
    purple: ['violet', 'iris', 'lavender', 'orchid', 'plasma', 'vapor', 'rose', 'orion'],
    violet: ['violet', 'iris', 'lavender', 'orchid'],
    blue: ['blue', 'ocean', 'sapphire', 'ice', 'lagoon', 'arctic', 'blueprint', 'lapis', 'deep night', 'blue hour', 'mist'],
    teal: ['teal', 'lagoon', 'cosmic teal', 'teal dusk', 'ocean', 'mint'],
    gold: ['golden', 'gold', 'citrus', 'amber', 'summer gold', 'golden hour'],
    golden: ['golden', 'gold', 'golden hour', 'golden morning'],
    yellow: ['citrus', 'gold', 'golden'],
    orange: ['ember', 'inferno', 'sunset', 'autumn', 'fire', 'agate', 'golden'],
    red: ['crimson', 'ember', 'inferno', 'fire', 'red'],
    green: ['emerald', 'forest', 'mint', 'malachite', 'matrix', 'classic green', 'spring', 'emerald & rose'],
    night: ['night', 'moonlight', 'moonlit', 'midnight', 'deep night', 'night ink', 'only sky'],
    dark: ['night', 'nero', 'midnight', 'deep night', 'moonlight'],
    sunset: ['sunset', 'dusk', 'golden hour', 'alpenglow', 'pink dusk', 'twilight', 'ember'],
    dusk: ['dusk', 'twilight', 'pink dusk', 'blue hour', 'teal dusk'],
    morning: ['sunrise', 'golden morning', 'morning teal', 'spring'],
    sunrise: ['sunrise', 'golden morning'],
    noon: ['midday', 'tropical noon'],
    day: ['midday', 'tropical noon'],
    winter: ['winter', 'snow', 'ice', 'arctic', 'smoke'],
    snowy: ['winter', 'snow'],
    moonlight: ['moonlit', 'moonlight', 'night'], moonlit: ['moonlit', 'moonlight'], moon: ['moonlit', 'moonlight'],
    snow: ['winter', 'snow', 'arctic'],
    autumn: ['autumn'], fall: ['autumn'],
    spring: ['spring', 'sakura'],
    storm: ['storm', 'moody', 'violet storm'], stormy: ['storm', 'moody'], moody: ['moody', 'storm', 'smoke'],
    neon: ['neon', 'outrun', 'vapor', 'electric'],
    white: ['white', 'carrara', 'white plum', 'pearl', 'ink', 'mist'],
    black: ['nero', 'night', 'mono', 'monochrome'],
    fire: ['fire', 'inferno', 'ember'], hot: ['inferno', 'fire', 'ember'],
    ice: ['ice', 'arctic'], cold: ['ice', 'arctic', 'winter'],
    pastel: ['pastel', 'candy', 'pastel dream', 'peach'],
    lake: ['lake', 'mountain lake', 'lake reflection', 'reflection'],
    clouds: ['sea of clouds'], cloud: ['sea of clouds'],
    tree: ['lone tree'], forest: ['pine forest'],
    eclipse: ['eclipse', 'diamond ring'], crescent: ['crescent'], full: ['full moon'],
    rings: ['yes'], earth: ['living world'], gas: ['gas giant'], lava: ['lava world'],
    red_planet: ['desert world'], mars: ['desert world'],
    canyon: ['canyon'],
    christmas: ['holiday'], city: ['city night'],
  };
  const EFFECTS = { oil: 'oil', painting: 'oil', painted: 'oil', impressionist: 'oil', pixel: 'pixel', pixels: 'pixel', '8-bit': 'pixel', retro_game: 'pixel', sketch: 'sketch', pencil: 'sketch', drawing: 'sketch', halftone: 'halftone', comic: 'halftone', 'pop-art': 'halftone', print: 'poster', poster: 'poster', 'screen-print': 'poster', mosaic: 'mosaic', tiles: 'mosaic' };
  const FORMATS = { phone: 'phone', mobile: 'phone', iphone: 'phone', android: 'phone', lockscreen: 'phone', desktop: 'desktop', laptop: 'desktop', monitor: 'desktop', tablet: 'tablet', ipad: 'tablet', square: 'square', instagram: 'square', ultrawide: 'ultra', poster: 'poster' };

  function tokens(text) {
    const words = text.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).filter(Boolean);
    const out = new Set(words);
    for (let i = 0; i < words.length - 1; i++) out.add(words[i] + '-' + words[i + 1]);
    for (let i = 0; i < words.length - 2; i++) out.add(words[i] + '-' + words[i + 1] + '-' + words[i + 2]);
    return { words, set: out };
  }
  const stem = (w) => w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');

  A.describe = function (text, rng) {
    const { words, set } = tokens(text);
    const stems = new Set([...set].map(stem));
    // 1. style
    let best = null, bestScore = 0;
    for (const id in TAGS) {
      if (!A.byId(id)) continue;
      const tags = TAGS[id].split(' ');
      let sc = 0;
      for (const tg of tags) if (set.has(tg) || stems.has(stem(tg))) sc += tg.includes('-') ? 2.5 : 1;
      sc += rng.random() * 0.01;
      if (sc > bestScore) { bestScore = sc; best = id; }
    }
    // "painting of a galaxy" etc: an effect word with no style word keeps the style random
    if (!best) best = rng.pick(A.generators).id;
    const gen = A.byId(best);
    // 2. settings: choose select options whose labels match the description
    const params = {};
    const own = new Set(TAGS[best] ? TAGS[best].split(' ') : []);
    const pw = words.filter((w) => !own.has(w) && !own.has(stem(w)));
    for (const p of gen.params || []) {
      if (p.type === 'select') {
        let pick = null, ps = 0;
        for (const o of p.options) {
          const label = o.label.toLowerCase();
          if (o.value === 'auto') continue;
          let sc = 0;
          for (let wi = 0; wi < pw.length; wi++) {
            const w = pw[wi];
            if (w.length > 2 && label.split(/[\s&]+/).includes(w)) sc += 1.5 + 0.1 / (wi + 1);
            const syn = SYN[w];
            if (syn) for (const sname of syn) if (label === sname || label.includes(sname)) { sc += label === sname ? 1.2 : 0.8; break; }
          }
          if (sc > ps) { ps = sc; pick = o.value; }
        }
        if (pick !== null) params[p.key] = pick;
      } else if (p.type === 'toggle') {
        const lab = p.label.toLowerCase();
        for (const w of words) if (w.length > 3 && lab.includes(w)) params[p.key] = !/^(no|without)$/.test(words[words.indexOf(w) - 1] || '');
      } else if (p.type === 'range') {
        const lab = p.label.toLowerCase().split(' ')[0];
        const i = words.findIndex((w) => stem(w) === stem(lab));
        if (i > 0) {
          const prev = words[i - 1];
          if (/^(more|many|lots|big|bigger|large|huge|strong|bright|tall|thick)$/.test(prev)) params[p.key] = p.min + (p.max - p.min) * 0.85;
          if (/^(less|few|fewer|small|smaller|tiny|subtle|soft|thin|no)$/.test(prev)) params[p.key] = p.min + (p.max - p.min) * 0.15;
        }
      }
    }
    // 3. effect and format
    let effect = 'none';
    for (const w of set) { const k = w.replace(/-/g, '_'); if (EFFECTS[w]) effect = EFFECTS[w]; else if (EFFECTS[k]) effect = EFFECTS[k]; }
    let format = null;
    for (const w of words) if (FORMATS[w]) format = FORMATS[w];
    return { gen: best, params, effect, format, matched: bestScore >= 1 };
  };
})();
