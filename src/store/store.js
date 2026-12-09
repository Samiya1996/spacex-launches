import { configureStore } from '@reduxjs/toolkit';
import cache from './cacheSlice.js';
import launches from './launchesSlice.js';
import rockets from './rocketsSlice.js';

export const createStore = (preloadedState) =>
  configureStore({ reducer: { cache, launches, rockets }, preloadedState });
