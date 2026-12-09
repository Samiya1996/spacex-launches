import { render, screen } from '@testing-library/react';
import { createStore } from '../src/store/store.js';
import { cachePut, launchCacheKey } from '../src/store/cacheSlice.js';
import { loadPage } from '../src/store/thunks.js';
import { selectLaunches } from '../src/store/launchesSlice.js';
import { loadPersistedCache, persistCache, clearPersistedCache } from '../src/store/persistCache.js';
import ErrorBoundary from '../src/components/ErrorBoundary.jsx';
import { installFetch, json } from './helpers.js';

beforeEach(() => sessionStorage.clear());
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('persisted cache', () => {
  it('saves cache changes (debounced) and restores them for a new store', () => {
    vi.useFakeTimers();
    const store = createStore();
    persistCache(store);
    const key = launchCacheKey('all', 1);
    store.dispatch(cachePut({ key, data: { n: 1 } }));
    expect(loadPersistedCache()).toBeUndefined(); // not yet written
    vi.advanceTimersByTime(300);
    const restored = loadPersistedCache();
    expect(restored.entries[key].data).toEqual({ n: 1 });
    expect(createStore({ cache: restored }).getState().cache.entries[key]).toBeDefined();
  });

  it('drops launch pages saved under an older cutoff but keeps the rocket list', () => {
    const store = createStore();
    persistCache(store);
    vi.useFakeTimers();
    store.dispatch(cachePut({ key: 'launches:-net:2020-01-01T00:00:00Z:all:1', data: { old: true } }));
    store.dispatch(cachePut({ key: launchCacheKey('all', 1), data: { fresh: true } }));
    store.dispatch(cachePut({ key: 'rockets', data: [] }));
    vi.advanceTimersByTime(300);
    expect(Object.keys(loadPersistedCache().entries).sort()).toEqual([launchCacheKey('all', 1), 'rockets'].sort());
  });

  it('ignores corrupt or foreign data and survives unavailable storage', () => {
    sessionStorage.setItem('spacex-launches:cache:v2', '{not json');
    expect(loadPersistedCache()).toBeUndefined();
    sessionStorage.setItem('spacex-launches:cache:v2', JSON.stringify({ entries: 5 }));
    expect(loadPersistedCache()).toBeUndefined();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(loadPersistedCache()).toBeUndefined();
    expect(() => clearPersistedCache()).not.toThrow();
  });

  it('shows saved launches after a reload even when the API is rate limited', async () => {
    installFetch({ total: 9 });
    const first = createStore();
    persistCache(first);
    await first.dispatch(loadPage(1));
    await new Promise((r) => setTimeout(r, 350));

    installFetch({ fail: () => json({ detail: 'Request was throttled. Expected available in 600 seconds.' }, 429) });
    const second = createStore({ cache: loadPersistedCache() });
    await second.dispatch(loadPage(1));
    expect(selectLaunches(second.getState())).toHaveLength(3);
    expect(second.getState().launches.stale).toMatchObject({ page: 1 });
    expect(second.getState().launches.stale.retryAt).toBeGreaterThan(Date.now());
  });
});

describe('ErrorBoundary', () => {
  it('replaces a crashed page with a message and a reload button', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const Boom = () => { throw new Error('boom'); };
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  });

  it('renders children normally', () => {
    render(<ErrorBoundary><p>fine</p></ErrorBoundary>);
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});
