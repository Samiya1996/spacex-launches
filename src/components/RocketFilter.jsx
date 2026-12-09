import { useDispatch, useSelector } from 'react-redux';
import { ALL_ROCKETS } from '../config.js';
import { selectRocket, loadRockets } from '../store/thunks.js';

export default function RocketFilter() {
  const dispatch = useDispatch();
  const rocketId = useSelector((s) => s.launches.rocketId);
  const { options, status } = useSelector((s) => s.rockets);
  // A rocket from the URL that isn't in the list yet (or the list failed to load) still needs an option,
  // otherwise the control would read "All rockets" above filtered rows.
  const unknown = rocketId !== ALL_ROCKETS && !options.some((r) => r.id === rocketId);

  return (
    <div className="filter">
      <label className="filter__label" htmlFor="rocket-filter">Rocket</label>
      <div className="select">
        <select
          id="rocket-filter"
          value={rocketId}
          disabled={status === 'loading'}
          onChange={(e) => dispatch(selectRocket(e.target.value))}
        >
          <option value={ALL_ROCKETS}>{status === 'loading' ? 'Loading rockets…' : 'All rockets'}</option>
          {unknown && <option value={rocketId}>Selected rocket</option>}
          {options.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <svg className="select__chevron" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="m5 8 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {status === 'error' && (
        <span className="filter__error" role="status">
          Couldn&apos;t load rockets.{' '}
          <button type="button" className="link-button" onClick={() => dispatch(loadRockets())}>Retry</button>
        </span>
      )}
    </div>
  );
}
