// Accessibility and System Theme Observer

export interface A11yPreferences {
  reducedMotion: boolean;
  highContrast: boolean;
  darkMode: boolean;
}

export class A11yTracker {
  public prefs: A11yPreferences = {
    reducedMotion: false,
    highContrast: false,
    darkMode: false,
  };

  private onChange: (prefs: A11yPreferences) => void;

  constructor(onChange: (prefs: A11yPreferences) => void) {
    this.onChange = onChange;
    if (typeof window !== 'undefined' && 'matchMedia' in window) {
      this.initMediaListeners();
    }
  }

  private initMediaListeners() {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const contrastQuery = window.matchMedia('(prefers-contrast: more)');
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

    this.prefs.reducedMotion = motionQuery.matches;
    this.prefs.highContrast = contrastQuery.matches;
    this.prefs.darkMode = darkQuery.matches;

    motionQuery.addEventListener('change', (e) => {
      this.prefs.reducedMotion = e.matches;
      this.onChange(this.prefs);
    });

    contrastQuery.addEventListener('change', (e) => {
      this.prefs.highContrast = e.matches;
      this.onChange(this.prefs);
    });

    darkQuery.addEventListener('change', (e) => {
      this.prefs.darkMode = e.matches;
      this.onChange(this.prefs);
    });
  }
}
