const STORAGE_KEY = 'spacex-launches:snapshot:v1';

/** How long a tab keeps the same "launched before" cutoff across reloads. */
export const SNAPSHOT_TTL_MS = 30 * 60 * 1000;

// Merely reading `sessionStorage` throws when the browser blocks site data.
const getStorage = () => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

const toCutoff = (ms) => new Date(ms).toISOString().slice(0, 19) + 'Z';

/**
 * The moment that defines which launches count as "launched". It decides the result set, so it is part of every
 * cache key. A reload within the TTL reuses the tab's cutoff, so saved pages and fresh pages describe the same
 * list and cannot shift against each other; after the TTL a new cutoff starts a clean snapshot.
 */
export function startSnapshot(storage = getStorage(), now = Date.now()) {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY));
    if (saved && Number.isFinite(saved.at) && now - saved.at >= 0 && now - saved.at < SNAPSHOT_TTL_MS) return toCutoff(saved.at);
  } catch {
    /* no storage or corrupt value: start a new snapshot */
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ at: now }));
  } catch {
    /* storage unavailable: the cutoff just lasts for this page load */
  }
  return toCutoff(now);
}
