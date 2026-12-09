import { createStore } from '../src/store/store.js';
import { loadPage, loadNextPage, selectRocket, loadRockets } from '../src/store/thunks.js';
import { selectLaunches, selectHasMore, selectLoadedPages } from '../src/store/launchesSlice.js';
import { cachePut, launchCacheKey } from '../src/store/cacheSlice.js';
import { CACHE_MAX_ENTRIES } from '../src/config.js';
import { installFetch, rawLaunch, json, deferred } from './helpers.js';
import { normalizeLaunch } from '../src/api/launchApi.js';
import { LAUNCHED_BEFORE } from '../src/config.js';

afterEach(() => vi.unstubAllGlobals());
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('pagination', () => {
  it('loads pages in order, tracks hasMore and de-duplicates shifted records', async () => {
    installFetch({ total: 7 });
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    expect(selectLaunches(store.getState())).toHaveLength(3);
    expect(selectHasMore(store.getState())).toBe(true);
    await store.dispatch(loadNextPage());
    await store.dispatch(loadNextPage());
    expect(selectLoadedPages(store.getState())).toBe(3);
    expect(selectLaunches(store.getState())).toHaveLength(7);
    expect(selectHasMore(store.getState())).toBe(false);
  });

  it('drops duplicate ids when the list shifts between requests', async () => {
    const page1 = [rawLaunch(0), rawLaunch(1), rawLaunch(2)];
    const page2 = [rawLaunch(2), rawLaunch(3), rawLaunch(4)]; // L2 repeated
    installFetch({ byRocket: { all: [...page1, ...page2.slice(1)] } });
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    store.dispatch({ type: 'launches/pageReceived', payload: { rocketId: 'all', page: 2, source: 'network', data: { count: 5, results: page2.map(normalizeLaunch) } } });
    expect(selectLaunches(store.getState()).map((l) => l.id)).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
  });
});

describe('cache-then-network', () => {
  it('serves cached data immediately, then revalidates and updates when data changed', async () => {
    const { impl } = installFetch();
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    const first = selectLaunches(store.getState())[0].mission;

    // Second visit to the same query: network is slow and returns a changed record.
    const gate = deferred();
    impl.mockImplementationOnce(async () => {
      await gate.promise;
      return json({ count: 60, results: [rawLaunch(0, { mission: { ...rawLaunch(0).mission, name: 'Renamed' } }), rawLaunch(1), rawLaunch(2)] });
    });
    const p = store.dispatch(selectRocket('all'));
    // selectRocket resets state; the cached page must be back before the network responds
    expect(selectLaunches(store.getState())[0]?.mission).toBe(first);
    expect(store.getState().launches.initial).toBe('ready');
    gate.resolve();
    await p;
    expect(selectLaunches(store.getState())[0].mission).toBe('Renamed');
  });

  it('keeps cached rows and flags stale when the refresh fails', async () => {
    const { impl } = installFetch();
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    impl.mockResolvedValueOnce(json({}, 503));
    await store.dispatch(selectRocket('all'));
    const s = store.getState().launches;
    expect(s.stale).toEqual({ page: 1 });
    expect(s.initial).toBe('ready');
    expect(selectLaunches(store.getState())).toHaveLength(3);
  });

  it('clears the stale flag when a later refresh succeeds unchanged', async () => {
    const { impl } = installFetch();
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    impl.mockResolvedValueOnce(json({}, 503));
    await store.dispatch(selectRocket('all'));
    expect(store.getState().launches.stale).toEqual({ page: 1 });
    await store.dispatch(selectRocket('all'));
    expect(store.getState().launches.stale).toBe(false);
  });

  it('surfaces an error when there is nothing cached', async () => {
    installFetch({ fail: () => json({}, 429) });
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    expect(store.getState().launches).toMatchObject({ initial: 'error', error: { kind: 'rate-limit', page: 1 } });
  });

  it('reports a failed later page as a footer error and keeps loaded rows', async () => {
    installFetch({ fail: (u) => (u.searchParams.get('offset') === '3' ? json({}, 500) : null) });
    const store = createStore();
    await store.dispatch(selectRocket('all'));
    await store.dispatch(loadNextPage());
    const s = store.getState().launches;
    expect(s.more).toBe('error');
    expect(s.error.page).toBe(2);
    expect(selectLaunches(store.getState())).toHaveLength(3);
  });

  it('de-duplicates concurrent requests for the same page', async () => {
    const { calls } = installFetch();
    const store = createStore();
    await Promise.all([store.dispatch(loadPage(1)), store.dispatch(loadPage(1))]);
    expect(calls.filter((u) => u.pathname.endsWith('/launches/'))).toHaveLength(1);
  });

  it('ignores a slow response for a filter the user already left', async () => {
    const slow = deferred();
    const { impl } = installFetch({ byRocket: { 161: [rawLaunch(100)] } });
    impl.mockImplementationOnce(async () => {
      await slow.promise;
      return json({ count: 1, results: [rawLaunch(99)] });
    });
    const store = createStore();
    const first = store.dispatch(selectRocket('all'));
    await store.dispatch(selectRocket('161'));
    slow.resolve();
    await first;
    await flush();
    expect(selectLaunches(store.getState()).map((l) => l.id)).toEqual(['L100']);
  });
});

describe('cache eviction', () => {
  it('keeps at most CACHE_MAX_ENTRIES, evicting the oldest', () => {
    const store = createStore();
    for (let i = 0; i < CACHE_MAX_ENTRIES + 5; i++) store.dispatch(cachePut({ key: `k${i}`, data: i }));
    const { entries, order } = store.getState().cache;
    expect(order).toHaveLength(CACHE_MAX_ENTRIES);
    expect(entries.k0).toBeUndefined();
    expect(entries[`k${CACHE_MAX_ENTRIES + 4}`]).toBeDefined();
  });
});

describe('request registry', () => {
  it('is per store: a pending request in one store does not block another', async () => {
    const gate = deferred();
    const { impl } = installFetch();
    impl.mockImplementationOnce(async () => { await gate.promise; return json({ count: 0, results: [] }); });
    const a = createStore();
    const pendingA = a.dispatch(selectRocket('all')); // never resolves until gate opens
    const b = createStore();
    await b.dispatch(selectRocket('all'));
    expect(selectLaunches(b.getState())).toHaveLength(3);
    expect(impl.mock.calls.filter(([u]) => u.includes('/launches/'))).toHaveLength(2); // one per store, not shared
    gate.resolve();
    await pendingA;
  });
});

describe('switching rocket', () => {
  it('aborts the previous rocket\'s in-flight launches request and leaves the rocket list alone', async () => {
    const signals = {};
    vi.stubGlobal('fetch', vi.fn((url, { signal }) => {
      const u = new URL(url);
      const name = u.pathname.includes('launcher') ? 'rockets' : (u.searchParams.get('rocket__configuration__id') || 'all');
      signals[name] = signal;
      return new Promise(() => {}); // never answers
    }));
    const store = createStore();
    store.dispatch(loadRockets());
    store.dispatch(selectRocket('all'));
    store.dispatch(selectRocket('161'));
    expect(signals.all.aborted).toBe(true);
    expect(signals.rockets.aborted).toBe(false);
    expect(signals['161'].aborted).toBe(false);
  });
});

describe('cache keys', () => {
  it('include the sort order, cutoff, rocket and page, because together they define the result set', () => {
    expect(launchCacheKey('161', 2)).toBe(`launches:-net:${LAUNCHED_BEFORE}:161:2`);
  });
});
