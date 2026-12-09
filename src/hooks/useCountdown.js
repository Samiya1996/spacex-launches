import { useEffect, useState } from 'react';

/** Whole seconds left until `endsAt` (epoch ms), ticking once a second; 0 when unset or passed. */
export function useCountdown(endsAt) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!endsAt || Date.now() >= endsAt) return undefined;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() >= endsAt) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    const refresh = setTimeout(tick, 0); // a new deadline must not be measured from a stale clock reading
    return () => {
      clearInterval(timer);
      clearTimeout(refresh);
    };
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
}
