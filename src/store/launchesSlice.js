import { createSlice, createSelector } from '@reduxjs/toolkit';
import { ALL_ROCKETS, PAGE_SIZE } from '../config.js';

const freshList = () => ({
  pages: {}, // page number -> launch ids, so a refreshed page replaces itself in place
  byId: {},
  total: null,
  initial: 'loading', // loading | ready | error  (first page)
  more: 'idle', // idle | loading | error        (subsequent pages)
  error: null,
  stale: false, // {page} of a failed background refresh while cached data is on screen
});

const initialState = { rocketId: ALL_ROCKETS, ...freshList() };

const launchesSlice = createSlice({
  name: 'launches',
  initialState,
  reducers: {
    rocketChanged: (_state, { payload: rocketId }) => ({ rocketId, ...freshList() }),

    pageRequested(state, { payload: { rocketId, page } }) {
      if (rocketId !== state.rocketId) return;
      state.error = null;
      if (page === 1) state.initial = 'loading';
      else state.more = 'loading';
    },

    pageReceived(state, { payload: { rocketId, page, data, source } }) {
      if (rocketId !== state.rocketId) return; // response for a filter the user already left
      state.pages[page] = data.results.map((l) => l.id);
      for (const launch of data.results) state.byId[launch.id] = launch;
      state.total = data.count;
      state.initial = 'ready';
      state.more = 'idle';
      state.error = null;
      if (source === 'network') state.stale = false;
    },

    refreshConfirmed(state, { payload: { rocketId } }) {
      if (rocketId === state.rocketId) state.stale = false; // revalidation matched the cache
    },

    pageFailed(state, { payload: { rocketId, page, error, hadCache } }) {
      if (rocketId !== state.rocketId) return;
      if (hadCache) {
        state.stale = { page, retryAt: error.retryAt }; // keep showing cached rows; just tell the user
        return;
      }
      state.error = { ...error, page };
      if (page === 1) state.initial = 'error';
      else state.more = 'error';
    },
  },
});

export const { rocketChanged, pageRequested, pageReceived, pageFailed, refreshConfirmed } = launchesSlice.actions;

const selectLaunchesState = (s) => s.launches;

/** Launches flattened in page order; de-duplicated because offsets can shift between requests. */
export const selectLaunches = createSelector(selectLaunchesState, ({ pages, byId }) => {
  const seen = new Set();
  const out = [];
  for (const page of Object.keys(pages).map(Number).sort((a, b) => a - b)) {
    for (const id of pages[page]) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(byId[id]);
      }
    }
  }
  return out;
});

export const selectLoadedPages = createSelector(selectLaunchesState, ({ pages }) =>
  Object.keys(pages).reduce((max, p) => Math.max(max, Number(p)), 0),
);

export const selectHasMore = createSelector(
  [selectLaunchesState, selectLoadedPages],
  ({ total }, loaded) => total !== null && loaded * PAGE_SIZE < total,
);

export default launchesSlice.reducer;
