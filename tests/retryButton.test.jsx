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

  it('is immediately usable when there is no wait time', () => {
    render(<RetryButton onClick={() => {}} />);
    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'false');
  });
});
