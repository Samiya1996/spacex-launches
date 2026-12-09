import { render, screen, act } from '@testing-library/react';
import RetryButton from '../src/components/RetryButton.jsx';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('RetryButton', () => {
  it('counts down, ignores clicks until the time is up, then retries', () => {
    const onClick = vi.fn();
    render(<RetryButton retryAt={Date.now() + 65_000} onClick={onClick} />);
    const button = screen.getByRole('button');
    expect(button).toHaveTextContent('Try again in 1:05');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    act(() => button.click());
    expect(onClick).not.toHaveBeenCalled();

    act(() => { vi.advanceTimersByTime(65_000); });
    expect(button).toHaveTextContent(/^Try again$/);
    expect(button).toHaveAttribute('aria-disabled', 'false');
    act(() => button.click());
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('keeps a constant accessible name and announces once when the wait ends', () => {
    render(<RetryButton retryAt={Date.now() + 3000} onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveTextContent('Try again in 0:03');
    expect(screen.getByRole('status')).toHaveTextContent('');
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByRole('status')).toHaveTextContent('You can try again now.');
  });

  it('measures a new deadline from the current time, not from when it mounted', () => {
    const { rerender } = render(<RetryButton retryAt={Date.now() + 1000} onClick={() => {}} />);
    act(() => { vi.advanceTimersByTime(600_000); }); // the button sits there for ten minutes
    rerender(<RetryButton retryAt={Date.now() + 120_000} onClick={() => {}} />);
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.getByRole('button')).toHaveTextContent('Try again in 2:00');
  });

  it('is immediately usable when there is no wait time', () => {
    render(<RetryButton onClick={() => {}} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'false');
  });
});
