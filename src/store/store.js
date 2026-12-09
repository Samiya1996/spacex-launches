import { configureStore } from '@reduxjs/toolkit';
import cache from './cacheSlice.js';
import launches from './launchesSlice.js';
import rockets from './rocketsSlice.js';

/**
 * `inflight` (request registry used by thunks.js) is created per store so stores never share requests.
 */
export const createStore = (preloadedState) =>
  configureStore({
    reducer: { cache, launches, rockets },
    preloadedState,
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: { inflight: new Map() } } }),
  });
