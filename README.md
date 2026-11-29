<<<<<<< HEAD
# Native Web Liquid Glass Engine

A browser-native, production-grade **Liquid Glass Rendering Engine** built from scratch using **Rust**, **WebAssembly**, **WGSL**, and **WebGPU**, with hardware-accelerated **WebGL2** and **CSS** fallbacks.

Inspired by Apple Liquid Glass design principles, the engine provides genuine optical refraction, Snell's law deflection, Cauchy's chromatic dispersion, continuous-curvature squircle geometry, dynamic microfacet specular glints, edge caustics, and interactive fluid ripple responses.

---

## Highlights

- **Physical Optical Refraction**: Evaluates vector Snell's law directly in GPU fragment shaders.
- **Cauchy Chromatic Dispersion**: Wavelength-dependent refraction splits Red, Green, and Blue light, creating organic rainbow caustics along curved bevel chamfers.
- **Continuous-Curvature Geometry**: 2D superellipse ($p=4.0$) signed distance field (SDF) eliminates sharp radius discontinuities.
- **Interactive Fluid Dynamics**: 2D wave equation PDE solver for pointer ripples and liquid meniscus deformations.
- **Modular Multi-Crate Architecture**:
  - `liquid-glass-core`: Optical physics, math, SDF geometry, wave solver, and memory layouts.
  - `liquid-glass-gpu`: WebGPU render pipelines, texture management, and WGSL shaders.
  - `liquid-glass-wasm`: `wasm-bindgen` browser interface.
- **Multi-Tier Fallbacks**:
  - **WebGPU + WGSL**: Full hardware acceleration.
  - **WebGL2 + GLSL ES 3.0**: Seamless fallback for browsers without WebGPU.
  - **CSS + SVG Filter**: High-performance accessible fallback for low-power devices.
- **On-Demand Frame Scheduling**: Zero GPU cycles wasted when static; sleeps automatically and wakes on interaction.
- **Built-in Accessibility**: Instant adaptation for `prefers-reduced-motion`, `prefers-contrast`, and dark appearance.

---

## Directory Structure

```
├── crates/
│   ├── liquid-glass-core/     # Rust optical physics, math, SDF & wave mechanics
│   ├── liquid-glass-gpu/      # Rust WebGPU pipeline & shader orchestrator
│   └── liquid-glass-wasm/     # Rust wasm-bindgen exports
├── shaders/
│   ├── glass.wgsl             # Optical refraction & dispersion WGSL shader
│   ├── blur.wgsl              # Frosted diffusion downsampler WGSL shader
│   ├── wave.wgsl              # 2D wave PDE simulation WGSL shader
│   └── fallback_webgl2.frag   # Production WebGL2 GLSL ES 3.0 shader
├── packages/
│   ├── engine/                # TypeScript core engine & component synchronizer
│   └── showcase/              # Interactive demonstration web application
├── benchmarks/                # Performance benchmarks
├── tests/                     # Automated mathematical and optical tests
├── docs/                      # Architectural, optical, and API documentation
└── README.md
```

---

## Installation & Usage

```bash
# Run automated tests
npm test

# Run microbenchmarks
npm run benchmark

# Start the interactive showcase application
cd packages/showcase && npm install && npm run dev
```

---

## License

MIT OR Apache-2.0
=======
# liquid-glass
>>>>>>> 441f6abbb3285bdfd93de3209f8bc00161a310b6
