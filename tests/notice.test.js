import { errorCopy } from '../src/components/Notice.jsx';

describe('errorCopy', () => {
  it('gives specific copy per error kind', () => {
    expect(errorCopy({ kind: 'rate-limit', retryAfter: 737 }).text).toMatch(/about 13 min/);
    expect(errorCopy({ kind: 'rate-limit', retryAfter: 20 }).text).toMatch(/about 1 min/);
    expect(errorCopy({ kind: 'rate-limit' }).text).toMatch(/few minutes/);
    expect(errorCopy({ kind: 'timeout', message: 'slow' }).title).toBe('Request timed out');
    expect(errorCopy({ kind: 'network', message: 'x' }).title).toBe("Can't reach the launch API");
    expect(errorCopy({ kind: 'unknown', message: 'bug' }).title).toBe("Couldn't load launches");
    expect(errorCopy({ kind: 'server', message: 'boom' })).toEqual({ title: "Couldn't load launches", text: 'boom' });
    expect(errorCopy(null).title).toBe("Couldn't load launches");
  });

  it('only says offline when the browser is offline', () => {
    const spy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    expect(errorCopy({ kind: 'network', message: 'x' }).title).toBe("You're offline");
    spy.mockRestore();
  });
});
