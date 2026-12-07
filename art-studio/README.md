# Aether — art studio

Make high-quality wallpapers and art right in your browser: outer space, landscapes, artistic drawings and abstract designs. Pick a style, press **New variation** until you love it, fine-tune with a few sliders, and download it at up to 8K.

No install, no account, no uploads: everything is generated on your own device.

![A sample of what Aether makes](gallery/nebula-r8.jpg)

## Use it

- **Easiest:** open [`dist/aether-studio.html`](dist/aether-studio.html) in a modern browser (Chrome, Edge, Firefox or Safari 15+). It is one self-contained file and works offline. Download it and double-click it.
- **From the source:** open [`index.html`](index.html). It loads the scripts in [`js/`](js).

### How it works for you

1. **Describe your picture**, in plain words or just a mood ("pink sunset over the ocean", "snowy peaks above the clouds", "oil painting of a galaxy", "cozy winter cabin for my phone"), or **choose a style** from the four tabs.
2. Press **New variation** (<kbd>Space</kbd>) for a fresh take, or the **grid button** (<kbd>O</kbd>) to see 8 options side by side and pick one. **Shuffle colors** (<kbd>C</kbd>) keeps the scene and changes only its colors; **Remix** (<kbd>M</kbd>) keeps the scene and tries new settings.
3. Adjust the style's sliders, choose a **size** (Desktop, Phone, Tablet, Square, Ultrawide, Dual screen, Poster or your exact screen) and **quality** (HD, 2K, 4K, 8K). For phones, preview it behind a lock-screen clock.
4. Add **text** (a quote, a name or a date, in five fonts) and a **finish**: an artistic effect (oil paint, pixel art, halftone, screen print, mosaic, pencil sketch, kaleidoscope, duotone, glitch, vintage film), glow, brightness, contrast, saturation, warmth, film grain and vignette.
5. **Download** as PNG or JPG, or download a **matching set** (desktop, phone and tablet versions of the same artwork in one .zip). Save favorites with the heart, and step back through recent creations with <kbd>←</kbd> <kbd>→</kbd>.
6. **Slideshow** (<kbd>P</kbd>): full screen, a new artwork every few seconds, from all styles, one category or your favorites.
7. **Inspiration** (<kbd>I</kbd>): 18 hand-picked looks plus a **picture of the day** that changes daily and is the same for everyone.
8. **Live** (<kbd>L</kbd>): 27 styles move — nebula gas drifts, auroras sway, waves roll, snow falls, lightning strikes, warp streaks fly. Choose **Video** to download an 8-second clip (MP4 or WebM, depending on the browser).

Every picture has a variation code. The same style, code and settings give the same picture at any size, so a preview you like downloads exactly as you saw it, only sharper.

## 53 styles

| Space | Nature | Art | Abstract |
|---|---|---|---|
| Nebula | Alpine Peaks (3D) | Flow Field | Aura Gradient |
| Spiral Galaxy | Desert Dunes (3D) | Watercolor | Liquid Marble |
| Planet Vista | Mountain Layers | Ink Mountains | Topography |
| Black Hole | Northern Lights | Paper Cut | Synthwave |
| Milky Way | Ocean Horizon | Low Poly | Silk |
| Moon & Eclipse | Misty Forest | Stained Glass | Fractal Bloom |
| Hyperspace | Rolling Hills | Mandala | Circle Packing |
| Alien World | Underwater | Bauhaus | Bokeh Lights |
| Comet | Lightning Storm | Cherry Blossom | Rainy Window |
|   | Winter Cabin | City Lights | Geode |
|   | Volcano | Patterns | Glossy Shapes (3D) |
|   | Tropical Beach | Star Chart | Neon Trails |
|   | Dreamy Clouds | Boho Retro | Ridgelines |
|   | Coral Reef | Zen Garden | Fireworks |
|   | Flower Fields |   |   |
|   | Waterfall |   |   |

## Gallery

All of these came straight out of the app (shown here at 1280×720; downloads go up to 7680×4320).

| | | |
|---|---|---|
| ![Nebula](gallery/nebula-r8.jpg) | ![Living world with rings](gallery/planet-m4.jpg) | ![Black hole](gallery/blackhole-a1.jpg) |
| ![Total eclipse](gallery/moon-d4.jpg) | ![Milky Way over a bare tree](gallery/milkyway-q7.jpg) | ![Hyperspace with a twist](gallery/warp-s8.jpg) |
| ![Lone peak above a sea of clouds](gallery/alpine-p2.jpg) | ![Golden lake among snowy peaks](gallery/alpine-p8.jpg) | ![Northern lights over a lake](gallery/aurora-q7.jpg) |
| ![Tropical ocean](gallery/ocean-s9.jpg) | ![Underwater light rays](gallery/underwater-t1.jpg) | ![Lightning over the sea](gallery/storm-b2.jpg) |
| ![Red dunes at sunset](gallery/dunes-k6.jpg) | ![Winter cabin at night](gallery/cabin-cb1.jpg) | ![Ink mountains](gallery/ink-a1.jpg) |
| ![Cherry blossom at dusk](gallery/blossom-a1.jpg) | ![City lights](gallery/city-g1.jpg) | ![Rain on a window](gallery/rain-c3.jpg) |
| ![Synthwave](gallery/synthwave-b2.jpg) | ![Fractal](gallery/fractal-q7.jpg) | ![Flow field](gallery/flow-q7.jpg) |
| ![Pearl glossy shapes](gallery/blobs-bl5.jpg) | ![Geode](gallery/geode-b2.jpg) | ![Malachite marble](gallery/marble-c3.jpg) |
| ![Mandala](gallery/mandala-r8.jpg) | ![Oil paint effect](gallery/alpine-p2-oil.jpg) | ![Kaleidoscope effect](gallery/nebula-r8-kaleido.jpg) |
| ![Volcano at night](gallery/volcano-v4.jpg) | ![Tropical beach at sunset](gallery/beach-bh1.jpg) | ![Alien world](gallery/alien-al4.jpg) |
| ![Star chart](gallery/starchart-sc1.jpg) | ![Dreamy clouds](gallery/clouds-cl1.jpg) | ![Boho retro sun](gallery/boho-bo3.jpg) |
| ![Comet over the desert](gallery/comet-co1.jpg) | ![Coral reef](gallery/reef-rf1.jpg) | ![Neon trails](gallery/neon-ne1.jpg) |
| ![Zen garden](gallery/zen-z2.jpg) | ![Ridgelines](gallery/ridgelines-rl1.jpg) | |

## How it's made

- **Plain HTML, CSS and JavaScript.** No libraries, no build step needed to run it. `tools/build.js` only inlines the scripts into the single-file version.
- **GPU styles** (space, 3D terrain, ocean, aurora, marble, fractals and more) are GLSL fragment shaders rendered in **tiles**, so even 8K images render without hitting GPU limits. The terrain is ray-marched with soft shadows, water reflections, aerial fog and a cloud layer, and it chooses its own camera: a tiny GPU probe measures the terrain along 24 candidate views and keeps the best-composed one. The black hole bends light by integrating photon paths around a Schwarzschild mass. Glossy Shapes are ray-marched signed-distance blobs.
- **Canvas styles** (watercolor, ink, paper cut, mandala and others) are drawn with the 2D canvas using seeded randomness and simplex noise.
- **Effects** (oil paint, halftone, pencil sketch and others) are post-processes that work on any style, measured relative to image size so previews match downloads.
- **Deterministic:** a seeded random generator (sfc32) means a style, code and settings always reproduce the same picture.
- Browsers without WebGL2 still get every 2D style; the GPU styles are marked as unavailable.

### Files

| Path | What it is |
|---|---|
| `index.html` | App shell, layout and styles |
| `js/core.js` | Random numbers, noise, palettes, the tiled shader renderer, the render pipeline, finishing (glow, color, grain, vignette) |
| `js/gen-space.js` | Nebula, galaxy, planet, black hole, Milky Way, moon and eclipse |
| `js/gen-nature.js` | 3D terrain (mountains, dunes, clouds), layers, aurora, ocean, forest |
| `js/gen-art.js` | Flow field, watercolor, ink, paper cut, low poly, stained glass, mandala, Bauhaus |
| `js/gen-abstract.js` | Aura, marble, topography, synthwave, silk, fractal, circle packing |
| `js/gen-extra.js` | Bokeh, cherry blossom, city lights, rolling hills, rainy window, underwater |
| `js/gen-more.js` | Lightning storm, geode, hyperspace, glossy shapes, winter cabin, volcano, patterns, tropical beach, star chart, boho retro, dreamy clouds, alien world |
| `js/zip.js` | A tiny ZIP writer for matching-set downloads |
| `js/effects.js` | Oil paint, pixel art, halftone, screen print, mosaic, pencil sketch, kaleidoscope, duotone, glitch, vintage film |
| `js/describe.js` | Turns a short description into a style and settings (keyword matching, offline) |
| `js/app.js` | The user interface |
| `tools/` | Build script and headless test, render and screenshot scripts (Playwright) |

### Developing

```bash
node tools/build.js                       # writes dist/aether-studio.html
node tools/render-all.js /tmp/out 1280 720 # renders every style to PNG and reports errors
node tools/check.js                       # renders every style twice and fails on errors or blank pictures
node tools/e2e.js                         # clicks through the app and checks a download
node tools/gallery.js                     # re-renders the README gallery
```
