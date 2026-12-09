import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BUTTON_PAGES } from '../config.js';
import { loadNextPage, retryFailed } from '../store/thunks.js';
import { selectHasMore, selectLoadedPages, selectLaunches } from '../store/launchesSlice.js';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll.js';
import { errorCopy } from './Notice.jsx';
import RetryButton from './RetryButton.jsx';
import { launchCount } from '../utils/format.js';

const Spinner = () => <span className="spinner" aria-hidden="true" />;

/**
 * Footer below the table. Pages 1-10 load via an explicit button;
 * from page 11 an IntersectionObserver sentinel loads more as the user scrolls.
 * The footer element is stable across states and is the focus target whenever the
 * control the user activated disappears, so keyboard focus never falls back to <body>.
 */
export default function LoadMore() {
  const dispatch = useDispatch();
  const more = useSelector((s) => s.launches.more);
  const error = useSelector((s) => s.launches.error);
  const total = useSelector((s) => s.launches.total);
  const hasMore = useSelector(selectHasMore);
  const loadedPages = useSelector(selectLoadedPages);
  const count = useSelector(selectLaunches).length;
  const footerRef = useRef(null);

  const useButton = loadedPages < BUTTON_PAGES;
  const loading = more === 'loading';
  const failed = more === 'error';
  const scrollEnabled = hasMore && !useButton && !loading && !failed;
  const { ref: sentinelRef, supported } = useInfiniteScroll(() => dispatch(loadNextPage()), {
    enabled: scrollEnabled,
    resetKey: loadedPages,
  });

  const focusFooter = () => footerRef.current?.focus({ preventScroll: true });
  // The "Try again" button is replaced by the loading state: keep keyboard focus in the footer.
  const retry = () => {
    dispatch(retryFailed());
    focusFooter();
  };

  // The "Load more" button is replaced by the scroll sentinel after page 10: keep focus in the footer.
  useEffect(() => {
    if (!useButton && document.activeElement === document.body) focusFooter();
  }, [useButton]);

  let content = null;
  if (failed) {
    const { title, text } = errorCopy(error);
    content = (
      <>
        <span className="footer__text" role="alert"><strong>{title}.</strong> {text}</span>
        <RetryButton retryAt={error.retryAt} onClick={retry} />
      </>
    );
  } else if (!hasMore) {
    if (!count) return null;
    content = <span className="footer__text">You&apos;ve reached the end · {launchCount(total)}</span>;
  } else if (useButton || !supported) {
    // aria-disabled (not `disabled`) so the button keeps keyboard focus while loading.
    content = (
      <button type="button" className="button" aria-disabled={loading} onClick={() => !loading && dispatch(loadNextPage())}>
        {loading ? <><Spinner /> Loading…</> : 'Load more launches'}
      </button>
    );
  } else {
    content = (
      <span className="footer__text" ref={sentinelRef}>
        {loading ? <><Spinner /> Loading more…</> : 'Scroll for more'}
      </span>
    );
  }

  return <div className="footer" ref={footerRef} tabIndex={-1}>{content}</div>;
}
