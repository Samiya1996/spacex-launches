import { useEffect, useRef } from 'react';

const SUPPORTED = typeof IntersectionObserver !== 'undefined';

/**
 * Calls `onReach` when the returned ref'd element scrolls near the viewport.
 * `resetKey` re-arms the observer after each load: an element that never left the
 * viewport (short content) would otherwise not fire again.
 * Returns `supported: false` where IntersectionObserver is missing so callers can show a button.
 */
export function useInfiniteScroll(onReach, { enabled, resetKey }) {
  const ref = useRef(null);
  const cb = useRef(onReach);
  useEffect(() => {
    cb.current = onReach; // latest callback, assigned outside render
  });
  const supported = SUPPORTED;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || !supported) return undefined;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && cb.current(),
      { rootMargin: '240px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, resetKey, supported]);

  return { ref, supported };
}
