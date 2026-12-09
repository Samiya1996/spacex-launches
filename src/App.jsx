import { useEffect } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import RocketFilter from './components/RocketFilter.jsx';
import LaunchesView from './components/LaunchesView.jsx';
import { ALL_ROCKETS } from './config.js';
import { loadRockets, selectRocket, retryFailed } from './store/thunks.js';

const readRocketParam = () => new URLSearchParams(window.location.search).get('rocket') || ALL_ROCKETS;

export default function App() {
  const dispatch = useDispatch();
  const store = useStore();
  const rocketId = useSelector((s) => s.launches.rocketId);
  const total = useSelector((s) => s.launches.total);
  const { options, status } = useSelector((s) => s.rockets);
  const errorKind = useSelector((s) => s.launches.error?.kind);

  // Initial load: restore the filter from the URL, then fetch rockets and the first page.
  useEffect(() => {
    const wanted = readRocketParam();
    const rocketsReady = dispatch(loadRockets());
    if (wanted === ALL_ROCKETS) {
      dispatch(selectRocket(ALL_ROCKETS));
      return;
    }
    // Validate a ?rocket= value against the real options first, so a stale id costs no launches request.
    rocketsReady.then(() => {
      const known = store.getState().rockets.options.some((r) => r.id === wanted);
      const failed = store.getState().rockets.status === 'error'; // can't validate: trust the URL
      dispatch(selectRocket(known || failed ? wanted : ALL_ROCKETS));
    });
  }, [dispatch, store]);

  // Keep the filter shareable in the URL.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (rocketId === ALL_ROCKETS) url.searchParams.delete('rocket');
    else url.searchParams.set('rocket', rocketId);
    window.history.replaceState(null, '', url);
  }, [rocketId]);

  // A stale/invalid ?rocket= value falls back to "all" once the real options are known.
  useEffect(() => {
    if (status === 'ready' && rocketId !== ALL_ROCKETS && !options.some((r) => r.id === rocketId)) {
      dispatch(selectRocket(ALL_ROCKETS));
    }
  }, [status, options, rocketId, dispatch]);

  // Recover automatically when the connection returns after a network failure.
  useEffect(() => {
    if (errorKind !== 'network') return undefined;
    const retry = () => dispatch(retryFailed());
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [errorKind, dispatch]);

  return (
    <div className="app">
      <header className="header">
        <div className="brand" aria-hidden="true">
          <svg viewBox="0 0 32 32" width="32" height="32"><rect width="32" height="32" rx="8" fill="currentColor" /><path d="M16 6c3 3 4 7 3 12l-3 3-3-3c-1-5 0-9 3-12z" fill="#fff" /></svg>
        </div>
        <div>
          <h1 className="title">SpaceX launches</h1>
          <p className="subtitle">Every Falcon, Starship and more, newest first.</p>
        </div>
      </header>
      <main>
        <div className="toolbar">
          <RocketFilter />
          {total !== null && <p className="count">{total.toLocaleString('en-US')} launches</p>}
        </div>
        <LaunchesView />
      </main>
    </div>
  );
}
