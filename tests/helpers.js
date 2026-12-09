import { vi } from 'vitest';
import recorded from './fixtures/launches-recorded.json';
import rocketsRecorded from './fixtures/rockets-recorded.json';

/** Builds a raw API launch (recorded real shape) with a unique id. */
export const rawLaunch = (i, over = {}) => {
  const base = recorded.results[i % recorded.results.length];
  return { ...structuredClone(base), id: `L${i}`, ...over };
};

/**
 * Fake `fetch` serving recorded data. `launches` is the full ordered list per rocket id
 * ('all' by default); pages are sliced by the request's limit/offset like the real API.
 */
export function installFetch({ total = 60, byRocket = {}, rocketsBody = rocketsRecorded, fail } = {}) {
  const calls = [];
  const all = Array.from({ length: total }, (_, i) => rawLaunch(i));
  const impl = vi.fn(async (url, { signal } = {}) => {
    const u = new URL(url);
    calls.push(u);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const failure = fail?.(u, calls.length);
    if (failure) return failure;
    if (u.pathname.endsWith('/launcher_configurations/')) return json(rocketsBody);
    const id = u.searchParams.get('rocket__configuration__id') || 'all';
    const list = byRocket[id] ?? (id === 'all' ? all : []);
    const limit = Number(u.searchParams.get('limit'));
    const offset = Number(u.searchParams.get('offset'));
    return json({ count: list.length, next: null, previous: null, results: list.slice(offset, offset + limit) });
  });
  vi.stubGlobal('fetch', impl);
  return { calls, impl };
}

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
