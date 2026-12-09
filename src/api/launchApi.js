import { API_BASE, PAGE_SIZE, ALL_ROCKETS, LAUNCHED_BEFORE, LAUNCH_ORDERING, REQUEST_TIMEOUT_MS } from '../config.js';

/** Error with a machine-readable `kind` so the UI can pick the right message. */
export class ApiError extends Error {
  /** @param {'network'|'timeout'|'rate-limit'|'server'|'client'|'data'} kind */
  constructor(kind, message, { retryAfter } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.retryAfter = retryAfter; // seconds, when the API says how long to wait
  }
}

/**
 * The API reports throttling as `{"detail": "Request was throttled. Expected available in 737 seconds."}`.
 * (The Retry-After header is not exposed to browsers by its CORS policy.)
 */
const waitSecondsFrom = (body) => Number(/(\d+)\s*seconds?/i.exec(body?.detail ?? '')?.[1]) || undefined;

async function getJson(url, signal) {
  // One controller for both the caller's cancellation and our timeout; `timedOut` tells them apart.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, { once: true });

  try {
    let res;
    try {
      res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    } catch (err) {
      if (timedOut) throw new ApiError('timeout', 'The launch API took too long to respond.');
      if (err?.name === 'AbortError') throw err;
      throw new ApiError('network', 'Could not reach the server. Check your connection.');
    }

    if (res.status === 429) {
      const body = await res.json().catch(() => null);
      throw new ApiError('rate-limit', 'Too many requests to the launch API.', { retryAfter: waitSecondsFrom(body) });
    }
    if (!res.ok) {
      throw new ApiError(res.status >= 500 ? 'server' : 'client', `The launch API responded with ${res.status}.`);
    }
    try {
      return await res.json();
    } catch {
      if (timedOut) throw new ApiError('timeout', 'The launch API took too long to respond.');
      throw new ApiError('data', 'The launch API returned an unreadable response.');
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}

/** Strips a "Rocket | Mission" style launch name down to the mission part. */
const missionFromLaunchName = (name = '') => name.split('|').pop().trim();

/**
 * Maps one API launch to the small shape the UI needs. Every field tolerates
 * null/missing data, which the API does return for upcoming or placeholder launches.
 */
export function normalizeLaunch(raw) {
  const config = raw?.rocket?.configuration;
  return {
    id: String(raw.id),
    mission: raw.mission?.name || missionFromLaunchName(raw.name) || 'Unnamed mission',
    rocket: config?.full_name || config?.name || 'Unknown rocket',
    date: raw.net ?? null,
    datePrecision: raw.net_precision?.name ?? null,
    details: (raw.mission?.description || '').trim(),
    patch: raw.image?.thumbnail_url || null,
    status: raw.status ? { name: raw.status.name, abbrev: raw.status.abbrev } : null,
  };
}

export function launchUrl({ rocketId = ALL_ROCKETS, page = 1 } = {}) {
  const params = new URLSearchParams({
    limit: String(PAGE_SIZE),
    offset: String((page - 1) * PAGE_SIZE),
    lsp__name: 'SpaceX', // `manufacturer__name` is silently ignored by API v2.3.0
    ordering: LAUNCH_ORDERING,
    net__lte: LAUNCHED_BEFORE,
  });
  if (rocketId !== ALL_ROCKETS) params.set('rocket__configuration__id', rocketId);
  return `${API_BASE}/launches/?${params}`;
}

/** @returns {Promise<{results: ReturnType<typeof normalizeLaunch>[], count: number}>} */
export async function fetchLaunchPage({ rocketId, page, signal }) {
  const body = await getJson(launchUrl({ rocketId, page }), signal);
  if (!Array.isArray(body?.results) || typeof body.count !== 'number') {
    throw new ApiError('data', 'The launch API returned unexpected data.');
  }
  try {
    return { results: body.results.map(normalizeLaunch), count: body.count };
  } catch {
    throw new ApiError('data', 'The launch API returned unexpected data.'); // e.g. a null item in the list
  }
}

/** @returns {Promise<{id: string, name: string}[]>} one option per SpaceX rocket configuration */
export async function fetchRockets({ signal } = {}) {
  const params = new URLSearchParams({ manufacturer__name: 'SpaceX', limit: '50' });
  const body = await getJson(`${API_BASE}/launcher_configurations/?${params}`, signal);
  if (!Array.isArray(body?.results)) {
    throw new ApiError('data', 'The launch API returned unexpected data.');
  }
  return body.results
    .map((r) => ({ id: String(r.id), name: r.full_name || r.name }))
    .filter((r) => r.name)
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}
