import { errorCopy } from '../src/components/Notice.jsx';

describe('errorCopy', () => {
  it('gives specific copy per error kind', () => {
    expect(errorCopy({ kind: 'rate-limit', retryAt: Date.now() + 5000 }).text).toMatch(/timer ends/);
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

import { render, screen } from '@testing-library/react';
import Notice from '../src/components/Notice.jsx';

describe('Notice', () => {
  it('keeps the action outside the alert so a changing action is not re-announced', () => {
    render(<Notice tone="error" title="Rate limit reached" action={<button type="button">Try again</button>}>Wait.</Notice>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Rate limit reached');
    expect(alert).not.toContainElement(screen.getByRole('button'));
  });
});
