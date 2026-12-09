import { useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import LaunchTable from './LaunchTable.jsx';
import LoadMore from './LoadMore.jsx';
import Notice, { errorCopy } from './Notice.jsx';
import { ALL_ROCKETS } from '../config.js';
import { selectLaunches } from '../store/launchesSlice.js';
import { selectRocket, retryFailed } from '../store/thunks.js';

export default function LaunchesView() {
  const dispatch = useDispatch();
  const { initial, more, error, stale, total, rocketId } = useSelector((s) => s.launches);
  const rocket = useSelector((s) => s.rockets.options.find((r) => r.id === rocketId));
  const launches = useSelector(selectLaunches);
  const resultsRef = useRef(null);

  // Buttons inside Notice unmount when activated; hand focus to the stable results region.
  const act = (action) => () => {
    dispatch(action);
    resultsRef.current?.focus({ preventScroll: true });
  };

  const loading = initial === 'loading';
  let body;

  if (initial === 'error') {
    const { title, text } = errorCopy(error);
    body = (
      <Notice tone="error" title={title} action={<button type="button" className="button button--primary" onClick={act(retryFailed())}>Try again</button>}>
        {text}
      </Notice>
    );
  } else if (initial === 'ready' && launches.length === 0) {
    const filtered = rocketId !== ALL_ROCKETS;
    body = (
      <Notice
        title={filtered ? `No launches found for ${rocket?.name ?? 'this rocket'}` : 'No launches to show right now'}
        action={filtered && <button type="button" className="button" onClick={act(selectRocket(ALL_ROCKETS))}>Clear filter</button>}
      >
        {filtered ? 'Try another rocket.' : 'Check back later.'}
      </Notice>
    );
  } else {
    const caption = loading ? 'Loading launches' : `SpaceX launches, ${launches.length} of ${total} shown`;
    const status = loading ? '' : more === 'loading' ? 'Loading more launches…' : `${launches.length} of ${total} launches loaded`;
    body = (
      <>
        {stale && <p className="banner" role="status">Showing saved results. We couldn&apos;t refresh them just now.</p>}
        <LaunchTable launches={launches} loading={loading} caption={caption} />
        <p className="sr-only" role="status" aria-live="polite">{status}</p>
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
