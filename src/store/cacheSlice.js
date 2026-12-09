import { createSlice } from '@reduxjs/toolkit';
import { CACHE_MAX_ENTRIES } from '../config.js';

export const launchCacheKey = (rocketId, page) => `launches:${rocketId}:${page}`;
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
      state.entries[key] = { data, fetchedAt: Date.now() };
      while (state.order.length > CACHE_MAX_ENTRIES) {
        delete state.entries[state.order.shift()];
      }
    },
    cacheClear(state) {
      state.entries = {};
      state.order = [];
    },
  },
});

export const { cachePut, cacheClear } = cacheSlice.actions;
export const selectCacheEntry = (state, key) => state.cache.entries[key];
export default cacheSlice.reducer;
