# SpaceX launches

[![CI](https://github.com/Samiya1996/spacex-launches/actions/workflows/ci.yml/badge.svg)](https://github.com/Samiya1996/spacex-launches/actions/workflows/ci.yml)

**Live demo:** https://samiya1996.github.io/spacex-launches/

React (JavaScript) + Redux Toolkit app that lists SpaceX launches from the public [Launch Library 2](https://ll.thespacedevs.com/docs/) API.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest + Testing Library
npm run build && npm run preview
```

## What it does
- Table of launches: mission, rocket, launch date, details and patch (`image.thumbnail_url`).
- Rocket filter (drop-down of every SpaceX rocket configuration); the choice is kept in the URL (`?rocket=<id>`).
- Pages of 3 records: pages 1–10 via a "Load more launches" button, infinite scroll from page 11.
- `cache-then-network` cache (see `src/store/thunks.js`): cached pages render immediately and are always revalidated; a failed revalidation keeps the cached rows and shows a notice. The cache is also saved to `sessionStorage`, so a reload in the same tab still shows data, even when the API is rate limited. Requests are de-duplicated and cancelled when the filter changes.
- Loading, empty, error (including API rate limits and offline) states; light and dark themes follow the system.

## Design notes
- **Custom cache:** the brief asks to mimic Apollo's `cache-then-network` policy, not to use Apollo, so the cache is a small hand-written Redux layer (`src/store/thunks.js`, `cacheSlice.js`). In a production app I would reach for RTK Query or Apollo instead of maintaining this.
- **`sessionStorage`, on purpose:** the saved cache is per tab and cleared when the tab closes. That keeps it simple and safe, since every saved page is revalidated against the network anyway, and nothing needs to survive a browser restart or be shared between tabs.

## API notes (deviations from the supplied URL)
- `manufacturer__name=SpaceX` is silently ignored by `/launches/` in v2.3.0 (it returns every launch, e.g. Sputnik), so the app queries `lsp__name=SpaceX`.
- Only launches up to a cutoff are listed, newest first (`net__lte`, `ordering=-net`). The cutoff defines the result set, so it is part of every cache key. A tab keeps the same cutoff for 30 minutes (`src/snapshot.js`), so reloads reuse a consistent set of saved pages; after that a new cutoff starts a clean snapshot.
- The API's `mission_patches` is not present in normal mode, so the patch column uses the launch's `image.thumbnail_url`, as the brief asks.
- The unauthenticated API allows roughly 15 requests per hour. The cache keeps this manageable and a friendly error with a retry countdown is shown when it is hit. An error boundary keeps a render crash from leaving a blank page.

## Dev tooling
`npm run capture -- <dir>` (after `npm run build`) writes the screenshot matrix used for design review, replaying recorded API responses from `tests/fixtures`.

## What I'd do differently
- **Data layer:** Redux was the brief's choice, and I hand-built the `cache-then-network` cache to show how it works. In a new project I would use TanStack Query, which gives caching, retries and pagination with far less code.
- **TypeScript:** I would use it to catch shape mismatches between the API data and the UI. Here I cover this with a null-tolerant `normalizeLaunch` and tests.
- **Structure:** the code is grouped by layer (`components/`, `store/`, `hooks/`), which is clearest at this size. With more features I would group by feature, such as `features/launches/`. Tests live in `tests/`; I would keep them next to their files if the project grew.
- **Styles:** one global stylesheet is fine at this size. Past it, I would move to CSS Modules.

