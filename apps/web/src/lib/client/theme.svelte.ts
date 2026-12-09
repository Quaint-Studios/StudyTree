import { page } from '$app/state';

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = 'light' | 'dark';

export const THEME_COOKIE_NAME = 'st_theme';
export const THEME_STORAGE_KEY = 'st_theme';

const THEME_PREFERENCE_SET: ReadonlySet<string> = new Set(THEME_PREFERENCES);
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && THEME_PREFERENCE_SET.has(value);
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemDark ? 'dark' : 'light';
}

function readCookieTheme(): ThemePreference | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)st_theme=(system|light|dark)(?:;|$)/);
  return match && isThemePreference(match[1]) ? match[1] : null;
}

function readStorageTheme(): ThemePreference | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(raw) ? raw : null;
  } catch {
    return null;
  }
}

function readSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readPageInitialTheme(): ThemePreference {
  try {
    const candidate = (page.data as { initialTheme?: unknown } | undefined)?.initialTheme;
    return isThemePreference(candidate) ? candidate : 'system';
  } catch {
    return 'system';
  }
}

function applyThemeToDocument(preference: ThemePreference, systemDark: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = resolveTheme(preference, systemDark);
}

function persistThemePreference(preference: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; secure' : '';

  if (preference === 'system') {
    try {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browsing contexts.
    }
    document.cookie = `${THEME_COOKIE_NAME}=; path=/; max-age=0; samesite=lax${secureFlag}`;
    return;
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
  document.cookie = `${THEME_COOKIE_NAME}=${preference}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secureFlag}`;
}

let initialized = $state(false);
let clientPreference = $state<ThemePreference>('system');
let systemDark = $state(false);

const resolvedTheme = $derived<ResolvedTheme>(
  resolveTheme(initialized ? clientPreference : readPageInitialTheme(), systemDark),
);

/**
 * Shared reactive theme state synchronized across NavDrawer, /account,
 * and /learn QuickPreferencesPopover without cross-request SSR leakage.
 */
export const themeState = {
  get preference(): ThemePreference {
    if (typeof window === 'undefined' || !initialized) {
      return readPageInitialTheme();
    }
    return clientPreference;
  },
  get resolved(): ResolvedTheme {
    return resolvedTheme;
  },
  set(next: ThemePreference): void {
    if (typeof window === 'undefined') return;
    initialized = true;
    clientPreference = next;
    systemDark = readSystemDark();
    persistThemePreference(next);
    applyThemeToDocument(next, systemDark);
  },
};

export function setThemePreference(next: ThemePreference): void {
  themeState.set(next);
}

/**
 * Initializes client theme state from cookie, storage, or server hint,
 * and subscribes to OS prefers-color-scheme changes. Returns a cleanup callback.
 */
export function initTheme(initialTheme?: ThemePreference): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const resolvedInitial =
    readCookieTheme() ??
    readStorageTheme() ??
    (isThemePreference(initialTheme) ? initialTheme : 'system');

  systemDark = readSystemDark();
  clientPreference = resolvedInitial;
  initialized = true;
  applyThemeToDocument(clientPreference, systemDark);

  if (typeof window.matchMedia !== 'function') {
    return () => {};
  }

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handleMediaChange = (event: MediaQueryListEvent) => {
    systemDark = event.matches;
    applyThemeToDocument(clientPreference, systemDark);
  };

  mediaQuery.addEventListener('change', handleMediaChange);
  return () => {
    mediaQuery.removeEventListener('change', handleMediaChange);
  };
}
