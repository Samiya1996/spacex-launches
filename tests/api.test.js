import { normalizeLaunch, launchUrl, fetchLaunchPage, fetchRockets } from '../src/api/launchApi.js';
import { installFetch, rawLaunch, json } from './helpers.js';

afterEach(() => vi.unstubAllGlobals());

describe('normalizeLaunch', () => {
  it('maps the recorded API shape', () => {
    const l = normalizeLaunch(rawLaunch(0));
    expect(l).toMatchObject({ id: 'L0', rocket: 'Falcon 9 Block 5' });
    expect(l.mission).toBeTruthy();
    expect(l.patch).toMatch(/^https:/);
  });
  it('tolerates null mission, image, rocket and date', () => {
    const l = normalizeLaunch({ id: 1, name: 'Falcon 9 Block 5 | Starlink 1', mission: null, image: null, rocket: null, net: null });
    expect(l).toMatchObject({ mission: 'Starlink 1', rocket: 'Unknown rocket', patch: null, date: null, details: '' });
  });
  it('falls back to a placeholder name', () => {
    expect(normalizeLaunch({ id: 2 }).mission).toBe('Unnamed mission');
  });
});

describe('launchUrl', () => {
  it('filters by SpaceX provider (manufacturer__name is ignored by the API) and offsets by page', () => {
    const u = new URL(launchUrl({ rocketId: 'all', page: 3 }));
    expect(u.searchParams.get('lsp__name')).toBe('SpaceX');
    expect(u.searchParams.get('limit')).toBe('3');
    expect(u.searchParams.get('offset')).toBe('6');
    expect(u.searchParams.has('rocket__configuration__id')).toBe(false);
  });
  it('uses a full timestamp for the launched-before cutoff', () => {
    expect(new URL(launchUrl({ page: 1 })).searchParams.get('net__lte')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });
  it('always sorts by a fixed order so offset pages stay stable', () => {
    for (const page of [1, 2, 11]) expect(new URL(launchUrl({ page })).searchParams.get('ordering')).toBe('-net');
  });
  it('filters on the server together with paging, so every page is a full page of the chosen rocket', () => {
    const q = new URL(launchUrl({ rocketId: '161', page: 2 })).searchParams;
    expect([q.get('rocket__configuration__id'), q.get('limit'), q.get('offset')]).toEqual(['161', '3', '3']);
  });
  it('adds the rocket configuration filter', () => {
    expect(new URL(launchUrl({ rocketId: '161', page: 1 })).searchParams.get('rocket__configuration__id')).toBe('161');
  });
});

describe('request errors', () => {
  const failWith = (res) => installFetch({ fail: () => res });
  it('maps 429 to rate-limit and reads the wait time from the response body', async () => {
    failWith(json({ detail: 'Request was throttled. Expected available in 737 seconds.' }, 429));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'rate-limit', retryAfter: 737 });
    failWith(json({}, 429));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'rate-limit', retryAfter: undefined });
    failWith(new Response('nope', { status: 429 }));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'rate-limit' });
  });
  it('times out a request that never answers, but rethrows caller cancellation as AbortError', async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal('fetch', vi.fn((_u, { signal }) => new Promise((_r, rej) => signal.addEventListener('abort', () => rej(new DOMException('Aborted', 'AbortError'))))));
      const timedOut = expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'timeout' });
      await vi.advanceTimersByTimeAsync(15001);
      await timedOut;
      const ctrl = new AbortController();
      const cancelled = expect(fetchLaunchPage({ rocketId: 'all', page: 1, signal: ctrl.signal })).rejects.toMatchObject({ name: 'AbortError' });
      ctrl.abort();
      await cancelled;
    } finally {
      vi.useRealTimers();
    }
  });
  it('maps 5xx to server and 4xx to client', async () => {
    failWith(json({}, 503));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'server' });
    failWith(json({}, 400));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'client' });
  });
  it('maps a thrown fetch to network', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'network' });
  });
  it('rejects malformed bodies', async () => {
    failWith(json({ nope: true }));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'data' });
    failWith(new Response('<html>', { status: 200 }));
    await expect(fetchRockets()).rejects.toMatchObject({ kind: 'data' });
  });
  it('lists rocket options sorted by name', async () => {
    installFetch();
    const rockets = await fetchRockets();
    expect(rockets.map((r) => r.name)).toEqual([...rockets.map((r) => r.name)].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));
    expect(rockets.find((r) => r.id === '161').name).toBe('Falcon Heavy');
  });
});

describe('malformed list items', () => {
  it('becomes a data error instead of a TypeError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ count: 1, results: [null] }), { status: 200 })));
    await expect(fetchLaunchPage({ rocketId: 'all', page: 1 })).rejects.toMatchObject({ kind: 'data' });
    vi.unstubAllGlobals();
  });
});
