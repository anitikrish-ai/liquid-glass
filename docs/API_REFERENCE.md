# API Reference & Component Integration Guide

## Quick Start

```typescript
import { LiquidGlassEngine, MATERIAL_PRESETS } from '@liquid-glass/engine';

// Initialize canvas and engine
const canvas = document.getElementById('glass-canvas') as HTMLCanvasElement;
const engine = new LiquidGlassEngine(canvas, {
  glassWgsl,
  blurWgsl,
  webgl2Frag,
});

await engine.init('webgpu'); // Automatically falls back to WebGL2 and CSS

// Register an existing DOM element
const button = document.getElementById('my-action-btn')!;
engine.register(button, 'button', {
  thickness: 22.0,
  roughness: 0.05,
});
```

## Declarative HTML Integration: `<liquid-glass>`

```html
<liquid-glass preset="button" thickness="18" corner-radius="16">
  <button class="label-btn">Liquid Action</button>
</liquid-glass>

<liquid-glass preset="panel" roughness="0.4" thickness="32">
  <div class="panel-content">
    <h3>Frosted Modal</h3>
    <p>Genuine optical refraction with dynamic chromatic dispersion.</p>
  </div>
</liquid-glass>
```

## Material Presets

| Preset | Description | Refractive Index | Roughness | Thickness |
|---|---|---|---|---|
| `button` | Crisp optical lens, tactile glint, fluid ripple | 1.54 | 0.04 | 18px |
| `panel` | Frosted backdrop diffusion, soft rim highlight | 1.48 | 0.42 | 32px |
| `navbar` | Continuous squircle floating navigation bar | 1.51 | 0.22 | 24px |
| `toolbar` | Responsive control bar with edge illumination | 1.50 | 0.18 | 20px |
| `sidebar` | High-legibility thick acrylic docked sheet | 1.46 | 0.35 | 40px |
| `dialog` | Centered modal backdrop with enhanced rim | 1.49 | 0.38 | 36px |
| `liquid_lens` | Viscous fluid ripple with accentuated dispersion | 1.58 | 0.02 | 28px |
| `custom` | Fully configurable custom glass material | Custom | Custom | Custom |

## Accessibility & System Modes

- **`prefers-reduced-motion`**: Automatically disables wave ripple simulation and fluid physics, preserving crisp optical transmission without disorienting movement.
- **`prefers-contrast: more`**: Increases edge border contrast and decreases refractive distortion behind text content to ensure WCAG AAA legibility.
- **`prefers-color-scheme: dark`**: Deepens glass body absorption and balances specular highlight luminance.
