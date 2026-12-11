import { Injectable, computed, effect, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'monoboard_theme';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly _theme = signal<ThemeMode>(this.resolveInitialTheme());

  readonly theme = this._theme.asReadonly();
  readonly isDark = computed(() => this._theme() === 'dark');

  constructor() {
    effect(() => {
      const activeTheme = this._theme();
      this.applyThemeToDocument(activeTheme);
    });

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemChange = (event: MediaQueryListEvent) => {
        if (!this.getStoredTheme()) {
          this._theme.set(event.matches ? 'dark' : 'light');
        }
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', onSystemChange);
      }
    }
  }

  toggleTheme(): void {
    const next: ThemeMode = this._theme() === 'dark' ? 'light' : 'dark';
    this._theme.set(next);
    this.persistTheme(next);
  }

  setTheme(mode: ThemeMode): void {
    this._theme.set(mode);
    this.persistTheme(mode);
  }

  private resolveInitialTheme(): ThemeMode {
    const stored = this.getStoredTheme();
    if (stored) {
      return stored;
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }

  private getStoredTheme(): ThemeMode | null {
    try {
      const value = localStorage.getItem(THEME_STORAGE_KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null;
    }
  }

  private persistTheme(mode: ThemeMode): void {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }

  private applyThemeToDocument(mode: ThemeMode): void {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    root.setAttribute('data-theme', mode);
    root.style.colorScheme = mode;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'dark' ? '#090909' : '#ffffff');
    }
  }
}
