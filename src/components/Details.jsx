import { useState, useId } from 'react';

const CLAMP_AT = 150; // characters; roughly where three lines overflow

/** Mission description clamped to three lines with an accessible expand toggle. */
export default function Details({ text, label }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  if (!text) return <span className="muted">No details available</span>;
  const long = text.length > CLAMP_AT;
  return (
    <>
      <p id={id} className={`details ${long && !open ? 'details--clamped' : ''}`}>{text}</p>
      {long && (
        <button type="button" className="link-button" aria-label={`${open ? 'Show less' : 'Show more'} about ${label}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  );
}
