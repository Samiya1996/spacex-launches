import { useDispatch, useSelector } from 'react-redux';
import LaunchTable from './LaunchTable.jsx';
import LoadMore from './LoadMore.jsx';
import Notice, { errorCopy } from './Notice.jsx';
import { ALL_ROCKETS } from '../config.js';
import { selectLaunches } from '../store/launchesSlice.js';
import { selectRocket, retryFailed } from '../store/thunks.js';

export default function LaunchesView() {
  const dispatch = useDispatch();
  const { initial, error, stale, total, rocketId } = useSelector((s) => s.launches);
  const rocket = useSelector((s) => s.rockets.options.find((r) => r.id === rocketId));
  const launches = useSelector(selectLaunches);

  if (initial === 'error') {
    const { title, text } = errorCopy(error);
    return (
      <Notice tone="error" title={title} action={<button type="button" className="button button--primary" onClick={() => dispatch(retryFailed())}>Try again</button>}>
        {text}
      </Notice>
    );
  }

  if (initial === 'ready' && launches.length === 0) {
    return (
      <Notice
        title={rocket ? `No launches found for ${rocket.name}` : 'No launches found'}
        action={rocketId !== ALL_ROCKETS && (
          <button type="button" className="button" onClick={() => dispatch(selectRocket(ALL_ROCKETS))}>Clear filter</button>
        )}
      >
        Try another rocket.
      </Notice>
    );
  }

  const loading = initial === 'loading';
  const caption = loading ? 'Loading launches' : `SpaceX launches, ${launches.length} of ${total} shown`;
  return (
    <>
      {stale && (
        <p className="banner" role="status">Showing saved results. We couldn&apos;t refresh them just now.</p>
      )}
      <LaunchTable launches={launches} loading={loading} caption={caption} />
      <p className="sr-only" role="status" aria-live="polite">{loading ? '' : `${launches.length} of ${total} launches loaded`}</p>
      {!loading && <LoadMore />}
    </>
  );
}
