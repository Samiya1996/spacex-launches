import { SNAPSHOT_KEY_PREFIX, ROCKETS_CACHE_KEY } from './cacheSlice.js';

const STORAGE_KEY = 'spacex-launches:cache:v2';
const SAVE_DELAY_MS = 300;

const isCacheShape = (c) => c && typeof c.entries === 'object' && Array.isArray(c.order);

const belongsToThisSnapshot = (key) => key === ROCKETS_CACHE_KEY || key.startsWith(SNAPSHOT_KEY_PREFIX);

/**
 * Cache saved earlier in this tab, or undefined (storage off, empty or corrupt). Launch pages from an older
 * snapshot (a different cutoff) are dropped so they can never be mixed with pages of the current one.
 */
export function loadPersistedCache() {
  try {
    const cache = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (!isCacheShape(cache)) return undefined;
    const order = cache.order.filter(belongsToThisSnapshot);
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
 * Saves the cache slice after it changes (debounced). `sessionStorage` is deliberate: per tab and gone when the
 * tab closes. Entries are always revalidated, so stale data is harmless and nothing needs to be durable.
 */
export function persistCache(store) {
  let last = store.getState().cache;
  let timer;
  return store.subscribe(() => {
    const { cache } = store.getState();
    if (cache === last) return;
    last = cache;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
      } catch {
        /* quota exceeded or storage disabled: the in-memory cache still works */
      }
    }, SAVE_DELAY_MS);
  });
}
