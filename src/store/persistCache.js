import { SNAPSHOT_KEY_PREFIX, ROCKETS_CACHE_KEY } from './cacheSlice.js';

const STORAGE_KEY = 'spacex-launches:cache:v2';
const SAVE_DELAY_MS = 300;

const isCacheShape = (c) => c && typeof c.entries === 'object' && Array.isArray(c.order);

// A saved entry is only reused if it has the shape the reducers expect; anything else would throw while rendering from cache.
const isValidEntry = (key, entry) =>
  key === ROCKETS_CACHE_KEY
    ? Array.isArray(entry?.data)
    : Array.isArray(entry?.data?.results) && typeof entry.data.count === 'number';

const isRestorable = (key, entry) => (key === ROCKETS_CACHE_KEY || key.startsWith(SNAPSHOT_KEY_PREFIX)) && isValidEntry(key, entry);

/**
 * Cache saved earlier in this tab, or undefined (storage off, empty or corrupt). Launch pages from an older
 * snapshot (a different cutoff) and malformed entries are dropped, so they can never be mixed with the current ones.
 */
export function loadPersistedCache() {
  try {
    const cache = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (!isCacheShape(cache)) return undefined;
    const order = cache.order.filter((key) => isRestorable(key, cache.entries[key]));
    return { order, entries: Object.fromEntries(order.map((key) => [key, cache.entries[key]])) };
  } catch {
    return undefined;
  }
}

export function clearPersistedCache() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

/**
 * Saves the cache slice after it changes (debounced, and immediately when the page is hidden).
 * `sessionStorage` is deliberate: per tab and gone when the tab closes. Entries are always revalidated,
 * so stale data is harmless and nothing needs to be durable. Returns a function that stops saving.
 */
export function persistCache(store) {
  let saved = store.getState().cache;
  let pending = false;
  let timer;

  const save = () => {
    clearTimeout(timer);
    if (!pending) return;
    pending = false;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store.getState().cache));
    } catch {
      /* quota exceeded or storage disabled: the in-memory cache still works */
    }
  };

  const unsubscribe = store.subscribe(() => {
    const { cache } = store.getState();
    if (cache === saved) return;
    saved = cache;
    pending = true;
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY_MS);
  });
  window.addEventListener('pagehide', save);

  return () => {
    unsubscribe();
    window.removeEventListener('pagehide', save);
    clearTimeout(timer);
  };
}
