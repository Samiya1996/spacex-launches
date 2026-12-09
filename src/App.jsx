import { useEffect, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import RocketFilter from './components/RocketFilter.jsx';
import LaunchesView from './components/LaunchesView.jsx';
import { ALL_ROCKETS } from './config.js';
import { loadRockets, selectRocket, retryFailed } from './store/thunks.js';
import { launchCount } from './utils/format.js';

const readRocketParam = () => new URLSearchParams(window.location.search).get('rocket') || ALL_ROCKETS;

export default function App() {
  const dispatch = useDispatch();
  const store = useStore();
  const rocketId = useSelector((s) => s.launches.rocketId);
  const total = useSelector((s) => s.launches.total);
  const errorKind = useSelector((s) => s.launches.error?.kind);
  const isStale = useSelector((s) => Boolean(s.launches.stale));
  // Read the deep link once. `booted` marks that the first selection was made, so the URL is never
  // rewritten (and a ?rocket= value never lost) before it has been applied.
  const [wanted] = useState(readRocketParam);
  const [booted, setBooted] = useState(wanted === ALL_ROCKETS);

  useEffect(() => {
    const rocketsReady = dispatch(loadRockets());
    if (wanted === ALL_ROCKETS) {
      dispatch(selectRocket(ALL_ROCKETS));
      return undefined;
    }
    // Validate a ?rocket= value against the real options first, so a stale id costs no launches request.
    // If the rocket list itself failed we can't validate: trust the URL.
    let cancelled = false;
    rocketsReady.then(() => {
      if (cancelled) return;
      const { options, status } = store.getState().rockets;
      const usable = status === 'error' || options.some((r) => r.id === wanted);
      dispatch(selectRocket(usable ? wanted : ALL_ROCKETS));
      setBooted(true);
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch, store, wanted]);

  // Keep the filter shareable in the URL.
  useEffect(() => {
    if (!booted) return;
    const url = new URL(window.location.href);
    if (rocketId === ALL_ROCKETS) url.searchParams.delete('rocket');
    else url.searchParams.set('rocket', rocketId);
    window.history.replaceState(null, '', url);
  }, [rocketId, booted]);

  // Recover automatically when the connection returns after a network failure
  // (or after a failed background refresh left saved results on screen).
  const needsRetry = errorKind === 'network' || isStale;
  useEffect(() => {
    if (!needsRetry) return undefined;
    const retry = () => {
      const { error, stale } = store.getState().launches;
      if (Date.now() < (error?.retryAt ?? stale?.retryAt ?? 0)) return; // still rate limited: wait for the countdown
      dispatch(retryFailed());
    };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [needsRetry, dispatch, store]);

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
          {total > 0 && <p className="count">{launchCount(total)}</p>}
        </div>
        <LaunchesView />
      </main>
    </div>
  );
}
