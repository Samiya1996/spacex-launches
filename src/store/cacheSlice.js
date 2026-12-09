import { createSlice } from '@reduxjs/toolkit';
import { CACHE_MAX_ENTRIES, LAUNCH_ORDERING, LAUNCHED_BEFORE } from '../config.js';

/** Everything that defines a result set is in the key: sort order, cutoff, rocket and page. */
export const SNAPSHOT_KEY_PREFIX = `launches:${LAUNCH_ORDERING}:${LAUNCHED_BEFORE}:`;
export const isLaunchKey = (key) => key.startsWith('launches:');
export const launchKeyPrefix = (rocketId) => `${SNAPSHOT_KEY_PREFIX}${rocketId}:`;
export const launchCacheKey = (rocketId, page) => `${launchKeyPrefix(rocketId)}${page}`;
export const ROCKETS_CACHE_KEY = 'rockets';

/**
 * Query cache backing the `cache-then-network` policy (see thunks.js):
 * entries are served instantly and always revalidated against the network.
 * `order` gives least-recently-written eviction so memory stays bounded.
 */
const cacheSlice = createSlice({
  name: 'cache',
  initialState: { entries: {}, order: [] },
  reducers: {
    cachePut(state, { payload: { key, data } }) {
      if (!(key in state.entries)) state.order.push(key);
      state.entries[key] = { data };
      while (state.order.length > CACHE_MAX_ENTRIES) {
        delete state.entries[state.order.shift()];
      }
    },
  },
});

export const { cachePut } = cacheSlice.actions;
export const selectCacheEntry = (state, key) => state.cache.entries[key];
export default cacheSlice.reducer;
