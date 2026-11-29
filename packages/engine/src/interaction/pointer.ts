// Pointer and Touch Interaction Tracker

export interface PointerState {
  x: number;
  y: number;
  pressure: number;
  waveEnergy: number;
  isHovering: boolean;
}

export class PointerTracker {
  private element: HTMLElement;
  public state: PointerState = {
    x: 0,
    y: 0,
    pressure: 0,
    waveEnergy: 0,
    isHovering: false,
  };

  private onActive: (u: number, v: number, strength: number) => void;

  constructor(
    element: HTMLElement,
    onActive: (u: number, v: number, strength: number) => void
  ) {
    this.element = element;
    this.onActive = onActive;
    this.attach();
  }

  private attach() {
    const el = this.element;

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      this.state.x = e.clientX - rect.left;
      this.state.y = e.clientY - rect.top;
      this.state.pressure = e.pressure || 0.5;
      this.state.isHovering = true;
    }, { passive: true });

    el.addEventListener('pointerleave', () => {
      this.state.isHovering = false;
      this.state.pressure = 0;
    });

    el.addEventListener('pointerdown', (e) => {
      const rect = el.getBoundingClientRect();
      const u = (e.clientX - rect.left) / Math.max(1, rect.width);
      const v = (e.clientY - rect.top) / Math.max(1, rect.height);
      this.state.waveEnergy = 1.0;
      this.onActive(u, v, 1.2);
    });
  }

  public decay(factor = 0.95) {
    this.state.waveEnergy *= factor;
    if (this.state.waveEnergy < 0.005) {
      this.state.waveEnergy = 0;
    }
  }
}
