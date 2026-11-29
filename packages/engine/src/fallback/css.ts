// CSS & SVG Filter Fallback System
// Used when GPU hardware acceleration is disabled or for low-power environments

import type { GlassMaterialConfig, GlassPresetName } from '../types.ts';
import { MATERIAL_PRESETS } from '../materials.ts';

export class CssGlassFallback {
  private static svgFilterInjected = false;

  public static ensureSvgFilter() {
    if (this.svgFilterInjected || typeof document === 'undefined') return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position: absolute; width: 0; height: 0; pointer-events: none;');
    svg.innerHTML = `
      <defs>
        <filter id="liquid-glass-refraction-fallback" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.015" numOctaves="2" result="noise"/>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="12" xChannelSelector="R" yChannelSelector="G"/>
        </filter>
      </defs>
    `;
    document.body.appendChild(svg);
    this.svgFilterInjected = true;
  }

  public static applyFallbackStyles(
    element: HTMLElement,
    preset: GlassPresetName,
    overrides?: GlassMaterialConfig,
    darkMode = false,
    highContrast = false
  ) {
    this.ensureSvgFilter();
    const mat = { ...MATERIAL_PRESETS[preset], ...overrides };

    const blurPx = Math.round((mat.roughness ?? 0.2) * 40);
    const radiusPx = mat.cornerRadius ?? 24;
    const borderAlpha = highContrast ? 0.9 : (mat.rimColor?.a ?? 0.6);
    const bgAlpha = darkMode ? 0.35 : (mat.tintColor?.a ?? 0.12);

    const bgColor = darkMode
      ? `rgba(18, 22, 28, ${bgAlpha})`
      : `rgba(255, 255, 255, ${bgAlpha})`;

    const borderColor = darkMode
      ? `rgba(255, 255, 255, ${borderAlpha * 0.35})`
      : `rgba(255, 255, 255, ${borderAlpha})`;

    const boxShadow = darkMode
      ? `0 12px 36px rgba(0, 0, 0, 0.45), inset 0 1px 1px rgba(255, 255, 255, 0.2)`
      : `0 12px 32px rgba(0, 0, 0, 0.08), inset 0 1px 1px rgba(255, 255, 255, 0.8)`;

    element.style.borderRadius = `${radiusPx}px`;
    element.style.background = bgColor;
    element.style.backdropFilter = `blur(${blurPx}px) saturate(180%)`;
    element.style.webkitBackdropFilter = `blur(${blurPx}px) saturate(180%)`;
    element.style.border = `1px solid ${borderColor}`;
    element.style.boxShadow = boxShadow;
    element.style.transition = 'background 0.25s ease, border-color 0.25s ease';
  }
}
