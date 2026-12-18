import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearGuestProgress,
  downloadGuestProgressJson,
  readGuestProgress,
  saveGuestLessonCompletion,
  setGuestAutoSave,
} from '#lib/client/guest-progress.ts';
import { GUEST_PROGRESS_STORAGE_KEY, type GuestProgressStore } from '#lib/domain/progress/guest.ts';

function createMemoryStorage(options?: { readonly throwOnSet?: boolean }) {
  const data = new Map<string, string>();
  const getItem = vi.fn((key: string) => data.get(key) ?? null);
  const setItem = vi.fn((key: string, value: string) => {
    if (options?.throwOnSet) {
      throw new Error('QuotaExceededError');
    }
    data.set(key, value);
  });
  const removeItem = vi.fn((key: string) => {
    data.delete(key);
  });
  const clear = vi.fn(() => {
    data.clear();
  });
  const key = vi.fn((index: number) => Array.from(data.keys())[index] ?? null);

  const storage: Storage = {
    get length() {
      return data.size;
    },
    getItem,
    setItem,
    removeItem,
    clear,
    key,
  };

  return { storage, data, getItem, setItem, removeItem };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('guest-progress client localStorage adapter', () => {
  it('stays safe under SSR when localStorage and document are unavailable', () => {
    vi.stubGlobal('localStorage', undefined);

    expect(readGuestProgress()).toBeNull();
    expect(
      saveGuestLessonCompletion({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).toBeNull();
    expect(setGuestAutoSave(true)).toBeNull();
    expect(() => clearGuestProgress()).not.toThrow();
    expect(
      downloadGuestProgressJson({
        version: 1,
        autoSave: false,
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
      }),
    ).toBe(false);
  });

  it('performs zero writes during readGuestProgress for empty, corrupted, or invalid payloads', () => {
    const { storage, data, setItem, removeItem } = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    expect(readGuestProgress()).toBeNull();

    data.set(GUEST_PROGRESS_STORAGE_KEY, '{not-valid-json');
    expect(readGuestProgress()).toBeNull();

    data.set(
      GUEST_PROGRESS_STORAGE_KEY,
      JSON.stringify({ version: 1, autoSave: false, entries: [], userId: 'usr_bad' }),
    );
    expect(readGuestProgress()).toBeNull();

    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
  });

  it('saves completions monotonically under st_guest_progress and clears cleanly', () => {
    const { storage, data, setItem, removeItem } = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const first = saveGuestLessonCompletion({
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });
    expect(first).toEqual({
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(data.has(GUEST_PROGRESS_STORAGE_KEY)).toBe(true);

    const second = saveGuestLessonCompletion(
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
      { enableAutoSave: true },
    );
    expect(second).toEqual({
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'tricky',
          lastMode: 'steady',
          sessionsCompleted: 2,
        },
      ],
    });
    expect(readGuestProgress()).toEqual(second);

    clearGuestProgress();
    expect(removeItem).toHaveBeenCalledWith(GUEST_PROGRESS_STORAGE_KEY);
    expect(data.has(GUEST_PROGRESS_STORAGE_KEY)).toBe(false);
    expect(readGuestProgress()).toBeNull();
  });

  it('removes st_guest_progress when setGuestAutoSave(false) is called with zero entries', () => {
    const { storage, data, removeItem } = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const enabled = setGuestAutoSave(true);
    expect(enabled).toEqual({ version: 1, autoSave: true, entries: [] });
    expect(data.has(GUEST_PROGRESS_STORAGE_KEY)).toBe(true);

    const disabledEmpty = setGuestAutoSave(false);
    expect(disabledEmpty).toBeNull();
    expect(removeItem).toHaveBeenCalledWith(GUEST_PROGRESS_STORAGE_KEY);
    expect(data.has(GUEST_PROGRESS_STORAGE_KEY)).toBe(false);

    saveGuestLessonCompletion(
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'flash',
      },
      { enableAutoSave: true },
    );
    const disabledWithEntries = setGuestAutoSave(false);
    expect(disabledWithEntries).toEqual({
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'growing',
          lastTier: 'growing',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });
    expect(data.has(GUEST_PROGRESS_STORAGE_KEY)).toBe(true);
  });

  it('handles private browsing setItem throws gracefully without throwing', () => {
    const { storage } = createMemoryStorage({ throwOnSet: true });
    vi.stubGlobal('localStorage', storage);

    expect(
      saveGuestLessonCompletion({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).toBeNull();
    expect(setGuestAutoSave(true)).toBeNull();
  });

  it('downloads JSON with expected filename and revokes object URL', () => {
    const emptyStore: GuestProgressStore = { version: 1, autoSave: true, entries: [] };
    expect(downloadGuestProgressJson(emptyStore)).toBe(false);

    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi.fn();
    const anchor = { href: '', download: '', click, remove };
    const createElement = vi.fn(() => anchor);
    const createObjectURL = vi.fn(() => 'blob:studytree-test');
    const revokeObjectURL = vi.fn();

    vi.stubGlobal('document', { createElement, body: { appendChild } });
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    const store: GuestProgressStore = {
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 2,
        },
      ],
    };

    expect(downloadGuestProgressJson(store)).toBe(true);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchor.href).toBe('blob:studytree-test');
    expect(anchor.download).toBe('studytree-local-progress.json');
    expect(appendChild).toHaveBeenCalledWith(anchor);
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:studytree-test');
  });
});
