export type ThemePreference = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'ihp:theme';

export function getThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') {
      return val;
    }
  } catch {
    // ignore storage failures
  }
  return 'system';
}

export function getEffectiveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function applyThemePreference(pref: ThemePreference): void {
  const root = document.documentElement;
  if (pref === 'system') {
    delete root.dataset.theme;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  } else {
    root.dataset.theme = pref;
    try {
      localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // ignore
    }
  }
}

export function cycleTheme(current: ThemePreference): ThemePreference {
  const effective = getEffectiveTheme(current);
  if (current === 'system') {
    return effective === 'dark' ? 'light' : 'dark';
  }
  if (current === 'light') return 'dark';
  return 'system';
}
