# Aether — art studio

Make high-quality wallpapers and art right in your browser: outer space, landscapes, artistic drawings and abstract designs. Pick a style, press **New variation** until you love it, fine-tune with a few sliders, and download it at up to 8K.

No install, no account, no uploads: everything is generated on your own device.

![A sample of what Aether makes](gallery/nebula.jpg)

## Use it

- **Easiest:** open [`dist/aether-studio.html`](dist/aether-studio.html) in a modern browser (Chrome, Edge, Firefox or Safari 15+). It is one self-contained file and works offline. Download it and double-click it.
- **From the source:** open [`index.html`](index.html). It loads the scripts in [`js/`](js).

### How it works for you

1. **Describe your picture** ("pink sunset over the ocean", "snowy peaks above the clouds", "oil painting of a galaxy"), or **choose a style** from the four tabs.
2. Press **New variation** (or <kbd>Space</kbd>) for a fresh take, or the **grid button** (<kbd>O</kbd>) to see 8 options side by side and pick one.
3. Adjust the style's sliders, choose a **size** (Desktop, Phone, Tablet, Square, Ultrawide, Poster or your exact screen) and **quality** (HD, 2K, 4K, 8K).
4. Add a **finish**: an artistic effect (oil paint, pixel art, halftone, screen print, mosaic, pencil sketch), glow, color tweaks, film grain and vignette.
5. **Download** as PNG or JPG. Save favorites with the heart, and step back through recent creations with <kbd>←</kbd> <kbd>→</kbd>.

Every picture has a variation code. The same style, code and settings give the same picture at any size, so a preview you like downloads exactly as you saw it, only sharper.

## 33 styles

| Space | Nature | Art | Abstract |
|---|---|---|---|
| Nebula | Alpine Peaks (3D, with lakes or a sea of clouds) | Flow Field | Aura Gradient |
| Spiral Galaxy | Desert Dunes (3D) | Watercolor | Liquid Marble |
| Planet Vista | Mountain Layers | Ink Mountains | Topography |
| Black Hole | Northern Lights | Paper Cut | Synthwave |
| Milky Way | Ocean Horizon | Low Poly | Silk |
| Moon & Eclipse | Misty Forest | Stained Glass | Fractal Bloom |
| | Rolling Hills | Mandala | Circle Packing |
| | Underwater | Bauhaus | Bokeh Lights |
| | | Cherry Blossom | Rainy Window |
| | | City Lights | |

## Gallery

All of these came straight out of the app (shown here at 1280×720; downloads go up to 7680×4320).

| | | |
|---|---|---|
| ![Nebula](gallery/nebula.jpg) | ![Planet with rings](gallery/planet.jpg) | ![Black hole](gallery/blackhole.jpg) |
| ![Total eclipse](gallery/moon.jpg) | ![Milky Way over a lone tree](gallery/milkyway.jpg) | ![Peaks above a sea of clouds](gallery/alpine.jpg) |
| ![Northern lights](gallery/aurora.jpg) | ![Tropical ocean](gallery/ocean.jpg) | ![Underwater light rays](gallery/underwater.jpg) |
| ![Red sand dunes](gallery/dunes.jpg) | ![Ink mountains](gallery/ink.jpg) | ![Cherry blossom at dusk](gallery/blossom.jpg) |
| ![Synthwave](gallery/synthwave.jpg) | ![Fractal](gallery/fractal.jpg) | ![Flow field](gallery/flow.jpg) |
| ![City lights](gallery/city.jpg) | ![Rainy window](gallery/rain.jpg) | ![Malachite marble](gallery/marble.jpg) |
| ![Mandala](gallery/mandala.jpg) | ![Oil paint effect on mountains above the clouds](gallery/alpine-oil.jpg) | |

## How it's made

- **Plain HTML, CSS and JavaScript.** No libraries, no build step needed to run it. `tools/build.js` only inlines the scripts into the single-file version.
- **GPU styles** (space, 3D terrain, ocean, aurora, marble, fractals and more) are GLSL fragment shaders rendered in **tiles**, so even 8K images render without hitting GPU limits. The terrain is ray-marched with soft shadows, water reflections, aerial fog and a cloud layer. The black hole bends light by integrating photon paths around a Schwarzschild mass.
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
| `js/effects.js` | Oil paint, pixel art, halftone, screen print, mosaic, pencil sketch |
| `js/describe.js` | Turns a short description into a style and settings (keyword matching, offline) |
| `js/app.js` | The user interface |
| `tools/` | Build script and headless test, render and screenshot scripts (Playwright) |

### Developing

```bash
node tools/build.js                       # writes dist/aether-studio.html
node tools/render-all.js /tmp/out 1280 720 # renders every style to PNG and reports errors
node tools/e2e.js                         # clicks through the app and checks a download
```
