import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { createStore } from './store/store.js';
import { loadPersistedCache, persistCache } from './store/persistCache.js';
import '@fontsource-variable/inter';
import './styles/global.css';

const cache = loadPersistedCache();
const store = createStore(cache && { cache });
persistCache(store);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <App />
      </Provider>
    </ErrorBoundary>
  </StrictMode>,
);
