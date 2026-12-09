import { startSnapshot, SNAPSHOT_TTL_MS } from '../src/snapshot.js';

const fakeStorage = (initial) => {
  const data = new Map(initial ? [['spacex-launches:snapshot:v1', initial]] : []);
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
};
const T0 = Date.parse('2026-12-09T10:00:00Z');

describe('startSnapshot', () => {
  it('starts a new snapshot at the current time and remembers it', () => {
    const storage = fakeStorage();
    expect(startSnapshot(storage, T0)).toBe('2026-12-09T10:00:00Z');
    expect(JSON.parse(storage.getItem('spacex-launches:snapshot:v1'))).toEqual({ at: T0 });
  });

  it('keeps the same cutoff across reloads within the TTL', () => {
    const storage = fakeStorage();
    startSnapshot(storage, T0);
    expect(startSnapshot(storage, T0 + SNAPSHOT_TTL_MS - 1000)).toBe('2026-12-09T10:00:00Z');
  });

  it('starts a clean snapshot once the TTL has passed', () => {
    const storage = fakeStorage();
    startSnapshot(storage, T0);
    expect(startSnapshot(storage, T0 + SNAPSHOT_TTL_MS)).toBe('2026-12-09T10:30:00Z');
  });

  it('copes with a browser that throws when sessionStorage is even read', () => {
    vi.spyOn(globalThis, 'sessionStorage', 'get').mockImplementation(() => { throw new DOMException('The operation is insecure.', 'SecurityError'); });
    expect(startSnapshot(undefined, T0)).toBe('2026-12-09T10:00:00Z');
    vi.restoreAllMocks();
  });

  it('copes with corrupt or unavailable storage', () => {
    expect(startSnapshot(fakeStorage('{nope'), T0)).toBe('2026-12-09T10:00:00Z');
    const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
    expect(startSnapshot(broken, T0)).toBe('2026-12-09T10:00:00Z');
  });
});
