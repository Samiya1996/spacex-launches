import { useState, useId, useRef, useLayoutEffect } from 'react';

/**
 * Mission description clamped to three lines. The "Show more" toggle only appears when the clamp
 * actually hides text (measured, and re-measured when the column resizes).
 */
export default function Details({ text, label }) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef(null);
  const id = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined; // while expanded keep the last result so "Show less" stays available
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, open]);

  if (!text) return <span className="muted">No details available</span>;
  return (
    <>
      <p id={id} ref={ref} className={`details ${open ? '' : 'details--clamped'}`}>{text}</p>
      {(overflows || open) && (
        <button
          type="button"
          className="link-button"
          aria-label={`${open ? 'Show less' : 'Show more'} about ${label}`}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  );
}
