import { fetchLaunchPage, fetchRockets } from '../api/launchApi.js';
import { cachePut, selectCacheEntry, launchCacheKey, ROCKETS_CACHE_KEY } from './cacheSlice.js';
import { pageRequested, pageReceived, pageFailed, rocketChanged, refreshConfirmed } from './launchesSlice.js';
import { rocketsRequested, rocketsReceived, rocketsFailed } from './rocketsSlice.js';

const serializeError = (e) => ({
  kind: e.kind || 'network',
  message: e.message || 'Something went wrong.',
  retryAfter: e.retryAfter,
});

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Generic `cache-then-network` runner (mimics Apollo's fetch policy):
 *  1. cache hit  -> deliver cached data immediately
 *  2. always     -> hit the network, update the cache, and deliver again only if data changed
 *                   (`onNetwork(data, changed)`)
 *  3. failure    -> with cached data on screen it is non-fatal, otherwise surfaced as an error
 */
/** `inflight` maps cache key -> {controller, promise}: repeat callers share one request, stale ones can be aborted. */
async function cacheThenNetwork({ dispatch, getState, inflight, key, load, onCached, onNetwork, onRequest, onError }) {
  if (inflight.has(key)) return inflight.get(key).promise;
  const cached = selectCacheEntry(getState(), key);
  if (cached) onCached(cached.data);
  else onRequest();

  const controller = new AbortController();
  const promise = (async () => {
    try {
      const data = await load(controller.signal);
      dispatch(cachePut({ key, data }));
      onNetwork(data, !cached || !isSame(cached.data, data));
    } catch (e) {
      if (e?.name === 'AbortError') return;
      onError(serializeError(e), Boolean(cached));
    } finally {
      if (inflight.get(key)?.controller === controller) inflight.delete(key);
    }
  })();
  inflight.set(key, { controller, promise });
  return promise;
}

/** Loads one page (1-based) for the currently selected rocket. */
export const loadPage = (page) => (dispatch, getState, { inflight }) => {
  const { rocketId } = getState().launches;
  const stillCurrent = () => getState().launches.rocketId === rocketId;
  return cacheThenNetwork({
    dispatch,
    getState,
    inflight,
    key: launchCacheKey(rocketId, page),
    load: (signal) => fetchLaunchPage({ rocketId, page, signal }),
    onRequest: () => dispatch(pageRequested({ rocketId, page })),
    onCached: (data) => dispatch(pageReceived({ rocketId, page, data, source: 'cache' })),
    onNetwork: (data, changed) => {
      if (!stillCurrent()) return;
      if (changed) dispatch(pageReceived({ rocketId, page, data, source: 'network' }));
      else dispatch(refreshConfirmed({ rocketId }));
    },
    onError: (error, hadCache) => dispatch(pageFailed({ rocketId, page, error, hadCache })),
  });
};

/** Switches the rocket filter, cancelling requests that belong to the previous filter. */
export const selectRocket = (rocketId) => (dispatch, _getState, { inflight }) => {
  for (const [key, { controller }] of inflight) {
    if (key.startsWith('launches:') && !key.startsWith(`launches:${rocketId}:`)) {
      controller.abort();
      inflight.delete(key);
    }
  }
  dispatch(rocketChanged(rocketId));
  return dispatch(loadPage(1));
};

/** Loads the next unloaded page; no-op while a request for it is already running. */
export const loadNextPage = () => (dispatch, getState) => {
  const { pages } = getState().launches;
  const next = Object.keys(pages).reduce((max, p) => Math.max(max, Number(p)), 0) + 1;
  return dispatch(loadPage(next));
};

/** Retries whichever page last failed. */
export const retryFailed = () => (dispatch, getState) => {
  const { error } = getState().launches;
  return dispatch(loadPage(error?.page ?? 1));
};

export const loadRockets = () => (dispatch, getState, { inflight }) =>
  cacheThenNetwork({
    dispatch,
    getState,
    inflight,
    key: ROCKETS_CACHE_KEY,
    load: (signal) => fetchRockets({ signal }),
    onRequest: () => dispatch(rocketsRequested()),
    onCached: (data) => dispatch(rocketsReceived(data)),
    onNetwork: (data, changed) => changed && dispatch(rocketsReceived(data)),
    onError: (error) => dispatch(rocketsFailed(error)),
  });
