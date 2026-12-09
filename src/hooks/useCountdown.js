import { useEffect, useState } from 'react';

/** Whole seconds left until `endsAt` (epoch ms), ticking once a second; 0 when unset or passed. */
export function useCountdown(endsAt) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!endsAt || Date.now() >= endsAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
}
