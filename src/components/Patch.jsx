import { useState } from 'react';

/** Launch thumbnail with a neutral fallback when missing or broken. */
export default function Patch({ src, label }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className="patch patch--empty" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M12 3c2.6 2.4 3.6 5.8 2.8 9.6L12 15l-2.8-2.4C8.4 8.8 9.4 5.4 12 3zm-3 13 3 2 3-2-.6 3h-4.8L9 16z" fill="currentColor" />
        </svg>
      </span>
    );
  }
  return (
    <img
      className="patch"
      src={src}
      alt={`${label} launch image`}
      width="56"
      height="56"
      referrerPolicy="no-referrer"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
