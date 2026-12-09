import { useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import LaunchTable from './LaunchTable.jsx';
import LoadMore from './LoadMore.jsx';
import Notice, { errorCopy } from './Notice.jsx';
import RetryButton from './RetryButton.jsx';
import { ALL_ROCKETS } from '../config.js';
import { selectLaunches } from '../store/launchesSlice.js';
import { selectRocket, retryFailed } from '../store/thunks.js';
import { formatCount } from '../utils/format.js';

const STALE_TEXT = "Showing saved results. We couldn't refresh them just now.";

/** Text for the always-mounted polite live region (screen readers announce changes to it). */
function statusText({ loading, more, stale, shown, total }) {
  if (loading) return 'Loading launches…';
  if (stale) return STALE_TEXT;
  if (more === 'loading') return 'Loading more launches…';
  return `${formatCount(shown)} of ${formatCount(total)} launches loaded`;
}

export default function LaunchesView() {
  const dispatch = useDispatch();
  const { initial, more, error, stale, total, rocketId } = useSelector((s) => s.launches);
  const rocket = useSelector((s) => s.rockets.options.find((r) => r.id === rocketId));
  const launches = useSelector(selectLaunches);
  const resultsRef = useRef(null);

  // The buttons below unmount (or the banner disappears) once activated, so keyboard focus is
  // handed to this stable region instead of falling back to <body>.
  const focusResults = () => resultsRef.current?.focus({ preventScroll: true });
  const retry = () => {
    dispatch(retryFailed());
    focusResults();
  };
  const clearFilter = () => {
    dispatch(selectRocket(ALL_ROCKETS));
    focusResults();
  };

  const loading = initial === 'loading';
  let body;

  if (initial === 'error') {
    const { title, text } = errorCopy(error);
    body = (
      <Notice tone="error" title={title} action={<RetryButton className="button button--primary" retryAt={error.retryAt} onClick={retry} />}>
        {text}
      </Notice>
    );
  } else if (initial === 'ready' && launches.length === 0) {
    const filtered = rocketId !== ALL_ROCKETS;
    body = (
      <Notice
        title={filtered ? `No launches found for ${rocket?.name ?? 'this rocket'}` : 'No launches to show right now'}
        action={filtered && <button type="button" className="button" onClick={clearFilter}>Clear filter</button>}
      >
        {filtered ? 'Try another rocket.' : 'Check back later.'}
      </Notice>
    );
  } else {
    const caption = loading ? 'Loading launches' : `SpaceX launches, ${formatCount(launches.length)} of ${formatCount(total)} shown`;
    body = (
      <>
        {stale && (
          <div className="banner">
            <span>{STALE_TEXT}</span>
            <RetryButton className="link-button" retryAt={stale.retryAt} onClick={retry}>Retry</RetryButton>
          </div>
        )}
        <LaunchTable launches={launches} loading={loading} caption={caption} />
        <p className="sr-only" role="status" aria-live="polite">
          {statusText({ loading, more, stale, shown: launches.length, total })}
        </p>
        {!loading && <LoadMore />}
      </>
    );
  }

  return (
    <section className="results" ref={resultsRef} tabIndex={-1} aria-label="Launches">
      {body}
    </section>
  );
}
