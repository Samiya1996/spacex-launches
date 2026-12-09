const STORAGE_KEY = 'spacex-launches:cache:v2';
const SAVE_DELAY_MS = 300;

const isCacheShape = (c) => c && typeof c.entries === 'object' && Array.isArray(c.order);

/** Cache saved by an earlier visit in this tab, or undefined (storage off, empty or corrupt). */
export function loadPersistedCache() {
  try {
    const cache = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    return isCacheShape(cache) ? cache : undefined;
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
