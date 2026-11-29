// Web Component: <liquid-glass>

import type { GlassMaterialConfig, GlassPresetName } from '../types.ts';

export class LiquidGlassComponent extends HTMLElement {
  static get observedAttributes() {
    return [
      'preset',
      'thickness',
      'roughness',
      'corner-radius',
      'refractive-index',
      'dispersion',
      'ripple',
    ];
  }

  private connected = false;

  connectedCallback() {
    this.connected = true;
    this.style.position = this.style.position || 'relative';
    this.style.display = this.style.display || 'inline-block';
    this.style.boxSizing = 'border-box';
    this.dispatchEvent(new CustomEvent('liquid-glass-connect', { bubbles: true }));
  }

  disconnectedCallback() {
    this.connected = false;
    this.dispatchEvent(new CustomEvent('liquid-glass-disconnect', { bubbles: true }));
  }

  attributeChangedCallback(name: string, oldValue: string, newValue: string) {
    if (oldValue !== newValue && this.connected) {
      this.dispatchEvent(new CustomEvent('liquid-glass-update', { bubbles: true }));
    }
  }

  public getMaterialConfig(): { preset: GlassPresetName; overrides: GlassMaterialConfig } {
    const preset = (this.getAttribute('preset') as GlassPresetName) || 'panel';
    const overrides: GlassMaterialConfig = {};

    if (this.hasAttribute('thickness')) {
      overrides.thickness = parseFloat(this.getAttribute('thickness')!);
    }
    if (this.hasAttribute('roughness')) {
      overrides.roughness = parseFloat(this.getAttribute('roughness')!);
    }
    if (this.hasAttribute('corner-radius')) {
      overrides.cornerRadius = parseFloat(this.getAttribute('corner-radius')!);
    }
    if (this.hasAttribute('refractive-index')) {
      overrides.refractiveIndex = parseFloat(this.getAttribute('refractive-index')!);
    }
    if (this.hasAttribute('dispersion')) {
      overrides.dispersion = parseFloat(this.getAttribute('dispersion')!);
    }
    if (this.hasAttribute('ripple')) {
      overrides.enableRipples = this.getAttribute('ripple') !== 'false';
    }

    return { preset, overrides };
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('liquid-glass')) {
  customElements.define('liquid-glass', LiquidGlassComponent);
}
