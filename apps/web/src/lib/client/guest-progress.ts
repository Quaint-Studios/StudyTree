import {
  GUEST_PROGRESS_SCHEMA_VERSION,
  GUEST_PROGRESS_STORAGE_KEY,
  buildGuestProgressExportPayload,
  mergeGuestLessonCompletion,
  parseGuestProgressStore,
  type GuestProgressStore,
} from '#lib/domain/progress/guest.ts';
import type { RecordLessonCompletionInput } from '#lib/domain/progress/index.ts';

export interface SaveGuestLessonOptions {
  readonly enableAutoSave?: boolean;
}

const EXPORT_FILENAME = 'studytree-local-progress.json';

function getBrowserStorage(): Storage | null {
  try {
    if (typeof globalThis.localStorage === 'undefined') {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function writeStore(storage: Storage, store: GuestProgressStore): boolean {
  try {
    storage.setItem(GUEST_PROGRESS_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads and validates opt-in local guest progress from browser localStorage.
 * Safe in SSR, private browsing, or with corrupted JSON; never writes to storage.
 */
export function readGuestProgress(): GuestProgressStore | null {
  const storage = getBrowserStorage();
  if (!storage) {
    return null;
  }

  let raw: string | null;
  try {
    raw = storage.getItem(GUEST_PROGRESS_STORAGE_KEY);
  } catch {
    return null;
  }

  if (raw === null || raw.length === 0) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  return parseGuestProgressStore(parsed);
}

/**
 * Merges a completed guest lesson run monotonically and persists it to localStorage.
 * Returns the updated store on success, or null if storage is unavailable or blocked.
 */
export function saveGuestLessonCompletion(
  input: RecordLessonCompletionInput,
  options: SaveGuestLessonOptions = {},
): GuestProgressStore | null {
  const storage = getBrowserStorage();
  if (!storage) {
    return null;
  }

  const current = readGuestProgress();
  let next: GuestProgressStore;
  try {
    next = mergeGuestLessonCompletion(
      current,
      input,
      options.enableAutoSave !== undefined ? { autoSave: options.enableAutoSave } : undefined,
    );
  } catch {
    return null;
  }

  return writeStore(storage, next) ? next : null;
}

/**
 * Updates the local auto-save preference for guest lessons.
 * When disabling auto-save with zero saved lesson entries, removes the storage key
 * completely so zero bytes remain stored in the browser.
 */
export function setGuestAutoSave(enabled: boolean): GuestProgressStore | null {
  const storage = getBrowserStorage();
  if (!storage) {
    return null;
  }

  const current = readGuestProgress();
  if (!enabled) {
    if (!current || current.entries.length === 0) {
      clearGuestProgress();
      return null;
    }

    const next: GuestProgressStore = {
      version: GUEST_PROGRESS_SCHEMA_VERSION,
      autoSave: false,
      entries: current.entries,
    };
    return writeStore(storage, next) ? next : null;
  }

  const next: GuestProgressStore = {
    version: GUEST_PROGRESS_SCHEMA_VERSION,
    autoSave: true,
    entries: current ? current.entries : [],
  };
  return writeStore(storage, next) ? next : null;
}

/**
 * Permanently removes opt-in local guest progress from browser localStorage.
 */
export function clearGuestProgress(): void {
  const storage = getBrowserStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(GUEST_PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted browser contexts.
  }
}

/**
 * Triggers a client-side JSON file download of the local guest progress summary.
 */
export function downloadGuestProgressJson(store: GuestProgressStore): boolean {
  if (
    store.entries.length === 0 ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof URL.revokeObjectURL !== 'function'
  ) {
    return false;
  }

  const payload = buildGuestProgressExportPayload(store);
  const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
    type: 'application/json',
  });
  const objectUrl = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = EXPORT_FILENAME;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
