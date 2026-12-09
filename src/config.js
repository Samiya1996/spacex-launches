import { startSnapshot } from './snapshot.js';

// All tunables live here so behaviour is easy to review and change.
export const API_BASE =
  import.meta.env.VITE_API_BASE || 'https://ll.thespacedevs.com/2.3.0';

/** Records per request ("page"). */
export const PAGE_SIZE = 3;

/** Pages loaded through the "Load more" button; page 11 onwards uses infinite scroll. */
export const BUTTON_PAGES = 10;

/**
 * Fixed sort for every launch query (newest first). Offset pagination is only stable with a
 * deterministic order, and the order is part of each cache key so a change can never mix cached pages.
 */
export const LAUNCH_ORDERING = '-net';

/** Max cached query results kept in memory (oldest evicted first). */
export const CACHE_MAX_ENTRIES = 100;

/** Rocket filter value meaning "no filter". */
export const ALL_ROCKETS = 'all';

/** Abort a request that takes longer than this (ms). */
export const REQUEST_TIMEOUT_MS = 15000;

/** Only launches up to this moment are listed (a full timestamp); see snapshot.js for how long it is kept. */
// Evaluated once at import on purpose: request URLs and cache keys must agree for the life of the page.
export const LAUNCHED_BEFORE = startSnapshot();
