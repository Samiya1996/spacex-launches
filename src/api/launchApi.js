import { API_BASE, PAGE_SIZE, ALL_ROCKETS, LAUNCHED_BEFORE } from '../config.js';

/** Error with a machine-readable `kind` so the UI can pick the right message. */
export class ApiError extends Error {
  /** @param {'network'|'rate-limit'|'server'|'client'|'data'} kind */
  constructor(kind, message, { status, retryAfter } = {}) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function getJson(url, signal) {
  let res;
  try {
    res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('network', 'Could not reach the server. Check your connection.');
  }

  if (res.status === 429) {
    const retryAfter = Number(res.headers.get('Retry-After')) || undefined;
    throw new ApiError('rate-limit', 'Too many requests to the launch API.', {
      status: 429,
      retryAfter,
    });
  }
  if (!res.ok) {
    const kind = res.status >= 500 ? 'server' : 'client';
    throw new ApiError(kind, `The launch API responded with ${res.status}.`, { status: res.status });
  }
  try {
    return await res.json();
  } catch {
    throw new ApiError('data', 'The launch API returned an unreadable response.');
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
    ordering: '-net',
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
  return { results: body.results.map(normalizeLaunch), count: body.count };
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
