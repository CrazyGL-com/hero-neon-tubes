<sub>*Hero made by [@ybouane](https://x.com/ybouane).*</sub>
<p align="center">
  <img src="https://crazygl.com/heroes/hero-neon-tubes/banner-full.png" alt="Neon Tubes" width="640">
</p>

# @crazygl/hero-neon-tubes

Flexible neon tubes float and bend through space, forming abstract loops. Each tube glows with its own colour and bloom.

## Demo
[Neon Tubes](https://crazygl.com/hero/neon-tubes)

## Install

```bash
npm install @crazygl/hero-neon-tubes
```

## Usage

```tsx
import NeonTubes from '@crazygl/hero-neon-tubes';

export default function Page() {
  return (
    <NeonTubes
      heading="Filaments."
      count={5}
      bloom={1}
      tintA="#ff6cd1"
      tintB="#5cf2ff"
      tintC="#a4ff60"
    />
  );
}
```

## Customise

- **Content** — `contentType` (heading / two-columns / custom), `heading`, `subheading`, or custom node columns.
- **Background** — `transparent` toggle, plus `bgTop` / `bgBottom` for the vertical gradient.
- **Tubes** — `tintA` / `tintB` / `tintC` cycled across tubes, `count` (2-9), `thickness` (0.4-2.5), `bloom` (0-2.5), and `speed` bend rate (0-2).
- **Typography** — `headingFontFamily`.

## Best for

- Retro-futurist and synthwave brand pages
- Nightlife, music, and streaming sites
- Creative agency and studio portfolios
- Gaming and event landing pages



This hero is part of [CrazyGL](https://crazygl.com), a collection of production-ready WebGL, canvas, 3D, and typography effects. Every CrazyGL hero ships with an agent-ready `SKILL.md` file that helps developers and coding agents adapt the effect into custom landing pages and interactive experiences.
