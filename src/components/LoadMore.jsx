import { useDispatch, useSelector } from 'react-redux';
import { BUTTON_PAGES } from '../config.js';
import { loadNextPage, retryFailed } from '../store/thunks.js';
import { selectHasMore, selectLoadedPages, selectLaunches } from '../store/launchesSlice.js';
import { useInfiniteScroll } from '../hooks/useInfiniteScroll.js';
import { errorCopy } from './Notice.jsx';

const Spinner = () => <span className="spinner" aria-hidden="true" />;

/**
 * Footer below the table. Pages 1-10 load via an explicit button;
 * from page 11 an IntersectionObserver sentinel loads more as the user scrolls.
 */
export default function LoadMore() {
  const dispatch = useDispatch();
  const more = useSelector((s) => s.launches.more);
  const error = useSelector((s) => s.launches.error);
  const total = useSelector((s) => s.launches.total);
  const hasMore = useSelector(selectHasMore);
  const loadedPages = useSelector(selectLoadedPages);
  const count = useSelector(selectLaunches).length;

  const useButton = loadedPages < BUTTON_PAGES;
  const loading = more === 'loading';
  const failed = more === 'error';
  const scrollEnabled = hasMore && !useButton && !loading && !failed;
  const { ref, supported } = useInfiniteScroll(() => dispatch(loadNextPage()), {
    enabled: scrollEnabled,
    resetKey: loadedPages,
  });

  if (failed) {
    const { title, text } = errorCopy(error);
    return (
      <div className="footer" role="alert">
        <span className="footer__text"><strong>{title}.</strong> {text}</span>
        <button type="button" className="button" onClick={() => dispatch(retryFailed())}>Try again</button>
      </div>
    );
  }

  if (!hasMore) {
    return count ? <p className="footer footer__text">You&apos;ve reached the end · {total} launches</p> : null;
  }

  if (useButton || !supported) {
    return (
      <div className="footer">
        <button type="button" className="button button--primary" disabled={loading} onClick={() => dispatch(loadNextPage())}>
          {loading ? <><Spinner /> Loading…</> : 'Load more launches'}
        </button>
      </div>
    );
  }

  return (
    <div className="footer" ref={ref}>
      {loading ? <span className="footer__text"><Spinner /> Loading more…</span> : <span className="footer__text">Scroll for more</span>}
    </div>
  );
}
