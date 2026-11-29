# Native Web Liquid Glass Engine - Architecture Specification

## Overview

The **Native Web Liquid Glass Engine** is a high-performance, browser-native rendering engine designed to bring genuine optical refraction, continuous-curvature squircle geometry, volumetric chromatic dispersion, and interactive fluid mechanics to modern web applications.

```mermaid
flowchart TD
    subgraph Browser["Browser DOM & Interaction"]
        HTML["HTML Components: Buttons, Navbars, Panels"]
        DOMSync["DOM Synchronizer (ResizeObserver, Scroll)"]
        Pointer["Pointer & Touch Tracker"]
        A11y["A11y & Theme Observer (Motion, Contrast, Theme)"]
    end

    subgraph Core["Engine Architecture"]
        Scheduler["Frame Scheduler (On-Demand Dirty Tracking)"]
        Bridge["WASM Bridge / Native Optical Math"]
        Materials["Material Presets & Serialization (128-byte std140)"]
    end

    subgraph GPU["Rendering Pipelines"]
        WebGPU["WebGPU Pipeline (WGSL Primary)"]
        WebGL2["WebGL2 Pipeline (GLSL ES 3.0 Fallback)"]
        CSS["CSS & SVG Displacement Fallback"]
    end

    subgraph Passes["GPU Render Passes"]
        Pass1["Backdrop Sampling Pass"]
        Pass2["Frosted Dual-Filter Blur Pass"]
        Pass3["Fluid Wave Perturbation Simulation"]
        Pass4["Optical Glass Composite Pass"]
    end

    HTML --> DOMSync
    Pointer --> Scheduler
    DOMSync --> Scheduler
    A11y --> Scheduler
    Scheduler --> Bridge
    Bridge --> Materials
    Materials --> WebGPU
    Materials --> WebGL2
    Materials --> CSS
    WebGPU --> Pass1
    Pass1 --> Pass2
    Pass2 --> Pass3
    Pass3 --> Pass4
```

## Key Architectural Principles

1. **Physical Accuracy Over Visual Tricks**: Rather than simulating glass with simple static CSS background blurs, the engine solves vector Snell's law refraction, Cauchy's chromatic dispersion, and continuous superellipse heightfield normals directly in GPU fragment shaders.
2. **Modular Multi-Crate Rust & WASM**: Core mathematical formulas, wave PDE solvers, and material descriptors are authored in Rust with zero-copy byte alignment matching WebGPU uniform buffers.
3. **Multi-Tier Degradation Architecture**:
   - **Tier 1 (WebGPU + WGSL)**: Full compute/fragment shaders, per-channel wavelength dispersion, GGX specular glints, rim caustics, and fluid wave ripples.
   - **Tier 2 (WebGL2 + GLSL ES 3.0)**: Hardware-accelerated Snell's law refraction, dispersion, and Fresnel reflections.
   - **Tier 3 (CSS + SVG Fallback)**: Accessible, GPU-friendly backdrop blur with dynamic border specular gradients and zero script overhead.
4. **On-Demand Frame Scheduling**: The engine avoids continuous 60fps RAF loops when surfaces are static. It transitions to sleep mode after 500ms of inactivity, waking instantaneously on pointer interaction, wave perturbation, or layout changes.
