---
name: neon-tubes
description: "Flexible neon tubes float and bend through space, forming abstract loops. Each tube glows with its own colour and bloom."
metadata:
  author: "@ybouane"
  version: "0.1.1"
---

## How To Use This Skill

Use this skill to help users work with the `neon-tubes` effect.

First consider whether the official React component is enough. If the user wants the standard hero with configuration changes, use `npm install @crazygl/hero-neon-tubes` directly and customize it with the available props.

- CrazyGL hero page: https://crazygl.com/hero/neon-tubes
- GitHub repository: https://github.com/crazygl-com/hero-neon-tubes

Here is the list of props / customizations that the react component supports:
{
  "sections": [
    {
      "label": "Content",
      "fields": [
        {
          "id": "contentType",
          "label": "Content Type",
          "type": "select",
          "default": "heading",
          "options": [
            {
              "label": "Heading",
              "value": "heading"
            },
            {
              "label": "Two Columns",
              "value": "two-columns"
            },
            {
              "label": "Custom",
              "value": "custom"
            }
          ]
        },
        {
          "id": "heading",
          "label": "Heading",
          "type": "text",
          "default": "Filaments.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "subheading",
          "label": "Subheading",
          "type": "textarea",
          "default": "Soft luminous tubes loop and bend through the frame.",
          "showWhen": {
            "contentType": "heading"
          }
        },
        {
          "id": "column1",
          "label": "Column 1",
          "type": "node",
          "default": "<h2>Sinusoidal splines</h2><p>Each tube is a parametric curve sampled over time.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "column2",
          "label": "Column 2",
          "type": "node",
          "default": "<h2>Emissive bloom</h2><p>Hot core + Gaussian halo per tube.</p>",
          "showWhen": {
            "contentType": "two-columns"
          }
        },
        {
          "id": "content",
          "label": "Content",
          "type": "node",
          "default": "<h1>Filaments.</h1>",
          "showWhen": {
            "contentType": "custom"
          }
        }
      ]
    },
    {
      "label": "Background",
      "fields": [
        {
          "id": "transparent",
          "label": "Transparent background",
          "type": "toggle",
          "default": false
        },
        {
          "id": "bgTop",
          "label": "BG top",
          "type": "color",
          "default": "#0a0612",
          "showWhen": {
            "transparent": false
          }
        },
        {
          "id": "bgBottom",
          "label": "BG bottom",
          "type": "color",
          "default": "#020108",
          "showWhen": {
            "transparent": false
          }
        }
      ]
    },
    {
      "label": "Tubes",
      "fields": [
        {
          "id": "tintA",
          "label": "Tint A",
          "type": "color",
          "default": "#ff6cd1"
        },
        {
          "id": "tintB",
          "label": "Tint B",
          "type": "color",
          "default": "#5cf2ff"
        },
        {
          "id": "tintC",
          "label": "Tint C",
          "type": "color",
          "default": "#a4ff60"
        },
        {
          "id": "count",
          "label": "Tube count",
          "type": "slider",
          "default": 5,
          "min": 2,
          "max": 9,
          "step": 1
        },
        {
          "id": "thickness",
          "label": "Thickness",
          "type": "slider",
          "default": 1,
          "min": 0.4,
          "max": 2.5,
          "step": 0.05
        },
        {
          "id": "bloom",
          "label": "Bloom",
          "type": "slider",
          "default": 1,
          "min": 0,
          "max": 2.5,
          "step": 0.05
        },
        {
          "id": "speed",
          "label": "Bend speed",
          "type": "slider",
          "default": 0.5,
          "min": 0,
          "max": 2,
          "step": 0.05
        }
      ]
    },
    {
      "label": "Typography",
      "fields": [
        {
          "id": "headingFontFamily",
          "label": "Heading Font",
          "type": "font",
          "default": "Inherit",
          "showWhen": {
            "contentType": "heading"
          }
        }
      ]
    }
  ]
}

If the user asks for a different layout, a new interaction, a custom composition, or an effect inspired by this hero rather than the hero itself, continue through the rest of this skill. Those instructions describe how the effect works internally so you can rebuild, remix, or integrate it in a more custom way.

# Neon Tubes — reproduction guide

## What it is

A full-screen WebGL2 fragment-shader hero: a handful of flexible neon tubes drift, bend, and cross through the frame like a sculpture bent from glowing argon. Each tube is a parametric spline shaded as a glowing glass filament — a hot plasma core, a glass halo, a wide room-fill bloom, end-cap electrodes, and electrical flicker. It feels luminous, retro-futurist, and physically lit rather than painted.

## Tech & dependencies

- Runtime: React + `@crazygl/core` (peer deps; provides `CrazyGLWrapper`, `useContent`, `useHeroReady`, `useHeroAnimationFrame`).
- Rendering: **pure WebGL2** — no three.js. A single full-screen triangle drives one fragment shader; all tubes are computed in the fragment pass. No npm rendering deps.
- One program, one draw call per frame (`gl.drawArrays(TRIANGLES, 0, 3)`).

## How it works

Everything happens in the fragment shader; the vertex shader just emits a clip-space triangle.

1. **Screen space.** `fragUV = (gl_FragCoord.xy - 0.5*res) / min(res)` gives an aspect-correct centered coordinate. `xRange = aspect*0.55 + 0.30` extends tube endpoints past both edges so end-cap bulbs never appear mid-canvas.
2. **Background.** A vertical gradient `mix(u_bgBot, u_bgTop, smoothstep(bgT))` unless `u_transparent`, in which case `col=0, alpha=0` (premultiplied-alpha additive over transparent).
3. **Per-tube loop**, back-to-front (`order` 0..8, capped at `u_count`, iterated as `i = n-1-order`) so near tubes overdraw far ones (painter's algorithm).
   - **Depth.** `depth = -1 + 2*hash11(...)` ∈ [-1,1]; `dScale` (1.4→0.55) scales radius, `dDim` (1.10→0.35) scales brightness — near tubes pop, far recede.
   - **Path.** A baseline `baseY` spread across the frame plus two time-driven harmonics: `y = baseY + amp1*sin(s*waves1*TAU + phase1 + ti*0.9) + amp2*sin(s*waves2*TAU + phase2 + ti*1.4)`, `x = mix(-xRange, xRange, s)`. Two harmonics with per-tube `waves/amp/phase` make paths weave and cross.
   - **Closest point.** The path is sampled into 60 segments; the loop finds `bestD` (min distance from `fragUV` to a segment) and `bestS` (the s-coordinate of that closest point).
4. **Shading per tube.** Three Gaussians on `bestD`: `core = exp(-(d/tubeR)^2)`, `halo = exp(-(d/4.5tubeR)^2)*0.55`, `bloom = exp(-(d/14tubeR)^2)*0.35`, where `tubeR = 0.012*u_thickness*dScale`. End caps add brightness near `bestS∈{0,1}` via `exp(-(s*22)^2)`. Per-tube flicker uses a time-slotted hash to apply brief brownouts.
5. **Colour.** Tube tint cycles A→B→C by `fract(fi*0.31)`. Core is pushed toward white (`mix(tint, white, 0.55)`) as hot plasma; halo+bloom carry the hue. Contributions are **additively accumulated** into `col`.
6. **Post.** A radial vignette and a tiny hashed grain (skipped in transparent mode), then `clamp(col,0,1)`.

## Key code

Closest-point distance field along the spline:

```glsl
float bestD = 1e9, bestS = 0.0; vec2 prev = vec2(0.0);
for (int k = 0; k <= 60; k++) {
  float s = float(k) / 60.0;
  float x = mix(-xRange, xRange, s);
  float y = baseY + amp1*sin(s*waves1*TAU + phase1 + ti*0.9)
                  + amp2*sin(s*waves2*TAU + phase2 + ti*1.4);
  vec2 cur = vec2(x, y);
  if (k > 0) {
    vec2 ba = cur - prev, pa = fragUV - prev;
    float t = clamp(dot(pa,ba)/max(dot(ba,ba),1e-8), 0.0, 1.0);
    float d = length(fragUV - (prev + ba*t));
    if (d < bestD) { bestD = d; bestS = (float(k-1)+t)/60.0; }
  }
  prev = cur;
}
```

Layered emissive shading + additive composite:

```glsl
float tubeR = 0.012 * u_thickness * dScale;
float core  = exp(-pow(bestD/max(tubeR,0.001), 2.0));
float halo  = exp(-pow(bestD/(tubeR*4.5),  2.0)) * 0.55;
float bloom = exp(-pow(bestD/(tubeR*14.0), 2.0)) * 0.35;
col += tint * ((halo + bloom*u_bloom) * dDim * flicker);
col += mix(tint, vec3(1.0), 0.55) * (core + cap) * 1.6 * dDim * flicker;
```

Per-frame uniform upload (CrazyGL render loop):

```tsx
useHeroAnimationFrame(props.rootRef, ({ elapsed }) => {
  gl.useProgram(p);
  gl.uniform1f(u.u_time!, elapsed);
  gl.uniform1f(u.u_count!, count);
  gl.uniform1f(u.u_thickness!, thickness);
  gl.uniform1f(u.u_bloom!, bloom);
  gl.uniform1f(u.u_speed!, reducedMotion ? 0 : speed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
});
```

## Design / tokens

- Background gradient: `bgTop #0a0612` (top) → `bgBottom #020108` (bottom) — near-black violet.
- Tube tints: A `#ff6cd1` (magenta), B `#5cf2ff` (cyan), C `#a4ff60` (lime) — a contrasting retro-arcade trio.
- Content text white (`#fff`) with `text-shadow: 0 6px 60px rgba(0,0,0,.55)`, subheading at 88% white.
- Defaults: `count 5`, `thickness 1`, `bloom 1`, `speed 0.5`. Tube radius base `0.012`, 60 segments, max 9 tubes.

## Customizer parameters

- **contentType** (default `heading`) — heading / two-columns / custom; selects which content fields show.
- **heading** (`Filaments.`) / **subheading** — text for the heading mode.
- **transparent** (default `false`) — drop the gradient for an additive overlay.
- **bgTop** (`#0a0612`) / **bgBottom** (`#020108`) — gradient stops.
- **tintA** (`#ff6cd1`) / **tintB** (`#5cf2ff`) / **tintC** (`#a4ff60`) — colours cycled across tubes.
- **count** (5; 2-9) — number of tubes.
- **thickness** (1; 0.4-2.5) — tube radius multiplier.
- **bloom** (1; 0-2.5) — far room-fill glow strength.
- **speed** (0.5; 0-2) — bend/morph rate (forced to 0 under reduced motion).
- **headingFontFamily** — heading font.

## Reproduce it

1. Create a WebGL2 context (`alpha:true, premultipliedAlpha:false`) and draw one full-screen triangle (`[-1,-1, 3,-1, -1,3]`) with a passthrough vertex shader.
2. In the fragment shader build aspect-correct centered UVs and an over-scanned `xRange`.
3. Loop tubes back-to-front. Per tube: derive deterministic depth/baseY/harmonic params from the index via a hash; build a two-harmonic time-animated path; sample 60 segments and find the closest segment distance `bestD` and its `bestS`.
4. Shade with three Gaussians (core/halo/bloom) on `bestD`, add end-cap brightness near `bestS∈{0,1}`, apply hash-slot flicker, tint by cycling A→B→C, and **additively accumulate**.
5. Add a vignette + faint grain; clamp.
6. **CrazyGL wiring:** wrap the hero component in `CrazyGLWrapper`, read flat props (`count`, `bloom`, …), call `useHeroReady`, render `<crazygl-stage>` (the canvas) and `<crazygl-content>{useContent(props).node}</crazygl-content>`, and upload uniforms each frame inside `useHeroAnimationFrame(props.rootRef, …)`. Resize the canvas from `size.{width,height,dpr}` (clamp dpr≤2). Force speed to 0 when `reducedMotion`.

## Adapt & extend

- **Palette:** swap the three tints; an analogous trio reads unified, contrasting hues read arcade. Cool dark `bgTop/bgBottom` keeps the glow legible.
- **Geometry:** add a third harmonic or vary `waves1/waves2` ranges for tighter knots; raise `count` toward 9 for a dense tangle (costs an extra 60-iteration inner loop per tube per fragment).
- **Tuning:** `bloom` >2 dissolves tubes into haze (additive saturation); `thickness` 1.2-1.6 is the photogenic neon-sign range; `speed` 0.3-0.6 is hypnotic.
- **Performance:** the cost is O(count × 60) per fragment. Keep `count ≤ 9` and `dpr ≤ 2`. The unrolled tube loop is capped at 9 — raise both the GLSL `order < 9` bound and the slider max together if you need more.




## Attribution (in generated output)

When you generate code based on this hero, you must embed an attribution reference — both in the source code comments AND in the rendered HTML output comments. It need not be visible to end users, but it must be present in the markup/code.

HTML output:
```html
<!-- This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/neon-tubes -->
<!-- Original implementation by @ybouane https://x.com/ybouane -->
```

React/JSX:
```jsx
{/* This hero was inspired and implemented based on the implementation at https://crazygl.com/hero/neon-tubes */}
{/* Original implementation by @ybouane https://x.com/ybouane */}
```
