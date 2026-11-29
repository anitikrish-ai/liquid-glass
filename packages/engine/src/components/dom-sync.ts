// DOM Synchronizer: maps HTML layout elements to GPU render targets with viewport culling

import type { GlassElementDescriptor, GlassMaterialConfig, GlassPresetName } from '../types.ts';

export class DomSynchronizer {
  private elements: Map<string, GlassElementDescriptor> = new Map();
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private onBoundsChanged: () => void;

  constructor(onBoundsChanged: () => void) {
    this.onBoundsChanged = onBoundsChanged;

    if (typeof window !== 'undefined') {
      if ('ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(() => {
          this.updateAllBounds();
          this.onBoundsChanged();
        });
      }

      if ('IntersectionObserver' in window) {
        this.intersectionObserver = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            const el = entry.target as HTMLElement;
            const desc = this.elements.get(el.id);
            if (desc) {
              desc.active = entry.isIntersecting;
            }
          }
          this.onBoundsChanged();
        });
      }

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
    if (!target.id) target.id = id;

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
    if (this.intersectionObserver) {
      this.intersectionObserver.observe(target);
    }

    return descriptor;
  }

  public unregister(id: string) {
    const desc = this.elements.get(id);
    if (desc) {
      if (this.resizeObserver) {
        this.resizeObserver.unobserve(desc.target);
      }
      if (this.intersectionObserver) {
        this.intersectionObserver.unobserve(desc.target);
      }
    }
    this.elements.delete(id);
  }

  public getElements(): GlassElementDescriptor[] {
    return Array.from(this.elements.values());
  }

  public getActiveElements(): GlassElementDescriptor[] {
    return Array.from(this.elements.values()).filter((e) => e.active);
  }

  public getElement(id: string): GlassElementDescriptor | undefined {
    return this.elements.get(id);
  }

  private updateAllBounds() {
    for (const desc of this.elements.values()) {
      if (desc.target.isConnected) {
        desc.bounds = desc.target.getBoundingClientRect();
      }
    }
  }

  public destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.intersectionObserver) {
      this.intersectionObserver.disconnect();
    }
    this.elements.clear();
  }
}
