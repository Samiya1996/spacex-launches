const ICONS = {
  error: 'M12 3 2 21h20L12 3zm1 14h-2v-2h2v2zm0-4h-2V9h2v4z',
  empty: 'M4 5h16v2H4V5zm0 6h16v2H4v-2zm0 6h10v2H4v-2z',
};

/** Centered message block used for empty and error states. */
export default function Notice({ tone = 'empty', title, children, action }) {
  return (
    <div className={`notice notice--${tone}`}>
      {/* Only the message is a live region: an action that changes (a countdown) must not be re-announced. */}
      <div className="notice__message" role={tone === 'error' ? 'alert' : 'status'}>
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d={ICONS[tone]} fill="currentColor" /></svg>
        <h2 className="notice__title">{title}</h2>
        {children && <p className="notice__text">{children}</p>}
      </div>
      {action}
    </div>
  );
}

export function errorCopy(error) {
  if (error?.kind === 'rate-limit') {
    const wait = error.retryAt ? 'You can try again when the timer ends.' : 'Please wait a few minutes and try again.';
    return { title: 'Rate limit reached', text: `The free launch API allows only a few requests per hour. ${wait}` };
  }
  if (error?.kind === 'timeout') return { title: 'Request timed out', text: error.message };
  if (error?.kind === 'network') {
    // fetch() rejects for DNS/CORS/host-down too, so only claim "offline" when the browser agrees.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return { title: offline ? "You're offline" : "Can't reach the launch API", text: error.message };
  }
  return { title: "Couldn't load launches", text: error?.message || 'Something went wrong.' };
}
