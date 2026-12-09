import { useCountdown } from '../hooks/useCountdown.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Retry button that waits out an API rate limit (`retryAt`) and shows the time left. */
export default function RetryButton({ retryAt, onClick, className = 'button', children = 'Try again' }) {
  const left = useCountdown(retryAt);
  // aria-disabled (not `disabled`) so the button keeps keyboard focus while it counts down.
  return (
    <button type="button" className={className} aria-disabled={left > 0} onClick={() => left === 0 && onClick()}>
      {left > 0 ? `${children} in ${clock(left)}` : children}
    </button>
  );
}
