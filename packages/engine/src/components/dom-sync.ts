// DOM Synchronizer: maps HTML layout elements to GPU render targets

import type { GlassElementDescriptor, GlassMaterialConfig, GlassPresetName } from '../types.ts';

export class DomSynchronizer {
  private elements: Map<string, GlassElementDescriptor> = new Map();
  private resizeObserver: ResizeObserver | null = null;
  private onBoundsChanged: () => void;

  constructor(onBoundsChanged: () => void) {
    this.onBoundsChanged = onBoundsChanged;

    if (typeof window !== 'undefined' && 'ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        this.updateAllBounds();
        this.onBoundsChanged();
      });

      window.addEventListener('scroll', () => {
        this.updateAllBounds();
        this.onBoundsChanged();
      }, { passive: true });

      window.addEventListener('resize', () => {
        this.updateAllBounds();
        this.onBoundsChanged();
      }, { passive: true });
    }
  }

  public register(
    target: HTMLElement,
    preset: GlassPresetName = 'panel',
    material: GlassMaterialConfig = {}
  ): GlassElementDescriptor {
    const id = target.id || `glass_${Math.random().toString(36).slice(2, 9)}`;
    const bounds = target.getBoundingClientRect();

    const descriptor: GlassElementDescriptor = {
      id,
      target,
      preset,
      material,
      active: true,
      bounds,
    };

    this.elements.set(id, descriptor);
    if (this.resizeObserver) {
      this.resizeObserver.observe(target);
    }

    return descriptor;
  }

  public unregister(id: string) {
    const desc = this.elements.get(id);
    if (desc && this.resizeObserver) {
      this.resizeObserver.unobserve(desc.target);
    }
    this.elements.delete(id);
  }

  public getElements(): GlassElementDescriptor[] {
    return Array.from(this.elements.values());
  }

  public getElement(id: string): GlassElementDescriptor | undefined {
    return this.elements.get(id);
  }

  private updateAllBounds() {
    for (const desc of this.elements.values()) {
      if (desc.active && desc.target.isConnected) {
        desc.bounds = desc.target.getBoundingClientRect();
      }
    }
  }

  public destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    this.elements.clear();
  }
}
