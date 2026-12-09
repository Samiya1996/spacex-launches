import { Component } from 'react';
import Notice from './Notice.jsx';
import { clearPersistedCache } from '../store/persistCache.js';

/** Last line of defence: a render crash shows a message and a reload button instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  // Cached data could be what crashed the page, so reloading starts from a clean cache.
  reload = () => {
    clearPersistedCache();
    window.location.reload();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="app">
        <Notice
          tone="error"
          title="Something went wrong"
          action={<button type="button" className="button button--primary" onClick={this.reload}>Reload page</button>}
        >
          The page hit an unexpected error.
        </Notice>
      </main>
    );
  }
}
