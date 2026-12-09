import { createSlice } from '@reduxjs/toolkit';
import { CACHE_MAX_ENTRIES, LAUNCH_ORDERING } from '../config.js';

/** Key prefix of every cached launch page for one rocket filter. */
export const launchKeyPrefix = (rocketId) => `launches:${LAUNCH_ORDERING}:${rocketId}:`;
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
