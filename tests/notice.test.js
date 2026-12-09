import { errorCopy } from '../src/components/Notice.jsx';

describe('errorCopy', () => {
  it('gives specific copy per error kind', () => {
    expect(errorCopy({ kind: 'rate-limit', retryAfter: 737 }).text).toMatch(/about 13 min/);
    expect(errorCopy({ kind: 'rate-limit', retryAfter: 20 }).text).toMatch(/about 1 min/);
    expect(errorCopy({ kind: 'rate-limit' }).text).toMatch(/few minutes/);
    expect(errorCopy({ kind: 'timeout', message: 'slow' }).title).toBe('Request timed out');
    expect(errorCopy({ kind: 'network', message: 'x' }).title).toBe("You're offline");
    expect(errorCopy({ kind: 'server', message: 'boom' })).toEqual({ title: "Couldn't load launches", text: 'boom' });
    expect(errorCopy(null).title).toBe("Couldn't load launches");
  });
});
