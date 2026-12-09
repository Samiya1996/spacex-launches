import { StrictMode } from 'react';
import { render, screen, within, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import App from '../src/App.jsx';
import { createStore } from '../src/store/store.js';
import { selectRocket } from '../src/store/thunks.js';
import { installFetch, json, rawLaunch } from './helpers.js';

const renderApp = () => render(<Provider store={createStore()}><App /></Provider>);
// Resolves once `n` body rows (plus the header row) are rendered; skeleton rows are aria-hidden.
const findRows = async (n = 3) => {
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(n + 1));
  return screen.getAllByRole('row');
};
const launchCalls = (calls) => calls.filter((u) => u.pathname.endsWith('/launches/'));

let observers;
beforeEach(() => {
  window.history.replaceState(null, '', '/');
  observers = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe() {} disconnect() { this.gone = true; }
  });
});
afterEach(() => vi.unstubAllGlobals());
const intersect = () => act(() => observers.filter((o) => !o.gone).forEach((o) => o.cb([{ isIntersecting: true }])));

it('shows the first 3 launches with mission, rocket, date, details and patch', async () => {
  installFetch();
  renderApp();
  const rows = await findRows(3);
  const first = within(rows[1]);
  expect(first.getByText(rawLaunch(0).mission.name)).toBeInTheDocument();
  expect(first.getByText('Falcon 9 Block 5')).toBeInTheDocument();
  expect(first.getByRole('img')).toHaveAttribute('src', expect.stringContaining('thumbnail'));
  expect(screen.getByText('60 launches')).toBeInTheDocument();
});

it('offers every SpaceX rocket in the filter and refetches when one is chosen', async () => {
  const { calls } = installFetch({ byRocket: { 161: [rawLaunch(5, { rocket: { configuration: { id: 161, full_name: 'Falcon Heavy' } } })] } });
  renderApp();
  const select = await screen.findByLabelText('Rocket');
  await waitFor(() => expect(within(select).getAllByRole('option').length).toBe(14)); // All + 13
  await userEvent.selectOptions(select, '161');
  expect(await screen.findByText('Falcon Heavy', { selector: 'td' })).toBeInTheDocument();
  expect(launchCalls(calls).at(-1).searchParams.get('rocket__configuration__id')).toBe('161');
  expect(window.location.search).toBe('?rocket=161');
});

it('restores the filter from the URL and falls back when the id is unknown', async () => {
  window.history.replaceState(null, '', '/?rocket=999999');
  installFetch();
  renderApp();
  await waitFor(() => expect(window.location.search).toBe(''));
  expect(await screen.findByLabelText('Rocket')).toHaveValue('all');
});

it('shows an empty state with a way back for a rocket without launches', async () => {
  installFetch({ byRocket: { 463: [] } });
  renderApp();
  const select = await screen.findByLabelText('Rocket');
  await waitFor(() => expect(within(select).getAllByRole('option').length).toBe(14));
  await userEvent.selectOptions(select, '463');
  expect(await screen.findByText(/No launches found for Super Heavy Prototype/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Clear filter' }));
  await findRows(3);
});

it('shows a rate-limit error and recovers on retry', async () => {
  let blocked = true;
  const { impl } = installFetch();
  const real = impl.getMockImplementation();
  impl.mockImplementation((url, opts) => (blocked && url.includes('/launches/') ? Promise.resolve(json({}, 429)) : real(url, opts)));
  renderApp();
  expect(await screen.findByText('Rate limit reached')).toBeInTheDocument();
  blocked = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await findRows(3);
});

it('still renders launches when the rockets request fails, and lets the user retry it', async () => {
  let rocketsDown = true;
  const { impl } = installFetch();
  const real = impl.getMockImplementation();
  impl.mockImplementation((url, o) => (rocketsDown && url.includes('launcher_configurations') ? Promise.resolve(json({}, 500)) : real(url, o)));
  renderApp();
  await findRows(3);
  expect(await screen.findByText(/Couldn't load rockets/)).toBeInTheDocument();
  rocketsDown = false;
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(within(screen.getByLabelText('Rocket')).getAllByRole('option').length).toBe(14));
});

it('loads pages 2-10 via the button, then switches to infinite scroll from page 11', async () => {
  const { calls } = installFetch({ total: 40 });
  renderApp();
  await findRows(3);
  for (let page = 2; page <= 10; page++) {
    await userEvent.click(await screen.findByRole('button', { name: 'Load more launches' }));
    await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1 + page * 3));
  }
  expect(screen.queryByRole('button', { name: 'Load more launches' })).not.toBeInTheDocument();
  expect(await screen.findByText('Scroll for more')).toBeInTheDocument();
  await intersect();
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1 + 33));
  expect(launchCalls(calls).at(-1).searchParams.get('offset')).toBe('30');
  await intersect();
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(1 + 36));
});

it('stops at the end of the list', async () => {
  installFetch({ total: 4 });
  renderApp();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more launches' }));
  expect(await screen.findByText(/reached the end · 4 launches/)).toBeInTheDocument();
  expect(screen.getAllByRole('row')).toHaveLength(1 + 4);
});

it('shows an inline retry when a later page fails and keeps loaded rows', async () => {
  let fail = true;
  const { impl } = installFetch();
  const real = impl.getMockImplementation();
  impl.mockImplementation((url, o) => (fail && url.includes('offset=3') ? Promise.resolve(json({}, 500)) : real(url, o)));
  renderApp();
  await userEvent.click(await screen.findByRole('button', { name: 'Load more launches' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn't load launches/);
  expect(screen.getAllByRole('row')).toHaveLength(4);
  fail = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(7));
});

it('handles launches with missing details, image and date', async () => {
  installFetch({ byRocket: { all: [rawLaunch(0, { mission: null, image: null, net: null, status: null, name: 'Falcon 9 | Mystery' })] } });
  renderApp();
  const row = (await findRows(1))[1];
  expect(within(row).getByText('Mystery')).toBeInTheDocument();
  expect(within(row).getByText('TBD')).toBeInTheDocument();
  expect(within(row).getByText('No details available')).toBeInTheDocument();
  expect(within(row).queryByRole('img')).not.toBeInTheDocument(); // decorative placeholder, no broken <img>
  expect(row.querySelector('.patch--empty')).toBeInTheDocument();
});

// happy-dom has no layout: fake the measured clamp so the overflow-driven toggle can be exercised.
const fakeLayout = (scrollHeight, clientHeight) => {
  const sh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight');
  const ch = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight');
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => scrollHeight });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => clientHeight });
  return () => {
    if (sh) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', sh); else delete HTMLElement.prototype.scrollHeight;
    if (ch) Object.defineProperty(HTMLElement.prototype, 'clientHeight', ch); else delete HTMLElement.prototype.clientHeight;
  };
};

it('offers "Show more" only when the description is actually truncated, and expands it', async () => {
  const restore = fakeLayout(90, 63); // content taller than the clamp
  try {
    installFetch({ byRocket: { all: [rawLaunch(0)] } });
    renderApp();
    const toggle = await screen.findByRole('button', { name: /^Show more about/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(screen.getByRole('button', { name: /^Show less about/ })).toHaveAttribute('aria-expanded', 'true');
  } finally {
    restore();
  }
});

it('hides "Show more" when the text fits, even if it is long', async () => {
  const restore = fakeLayout(63, 63);
  try {
    installFetch({ byRocket: { all: [rawLaunch(0, { mission: { ...rawLaunch(0).mission, description: 'x '.repeat(100) } })] } });
    renderApp();
    await findRows(1);
    expect(screen.queryByRole('button', { name: /Show (more|less)/ })).not.toBeInTheDocument();
  } finally {
    restore();
  }
});

it('does not truncate long mission names', async () => {
  const name = 'Starlink Group 12-345 '.repeat(8);
  installFetch({ byRocket: { all: [rawLaunch(0, { mission: { ...rawLaunch(0).mission, name } })] } });
  renderApp();
  const row = (await findRows(1))[1];
  expect(within(row).getByText(name.trim())).toBeInTheDocument();
});

it('shows a stand-in option when ?rocket= is trusted but the rocket list failed to load', async () => {
  window.history.replaceState(null, '', '/?rocket=161');
  const { impl } = installFetch({ byRocket: { 161: [rawLaunch(7)] } });
  const real = impl.getMockImplementation();
  impl.mockImplementation((url, o) => (url.includes('launcher_configurations') ? Promise.resolve(json({}, 500)) : real(url, o)));
  renderApp();
  await findRows(1);
  expect(screen.getByLabelText('Rocket')).toHaveValue('161');
  expect(screen.getByRole('option', { name: 'Selected rocket' })).toBeInTheDocument();
  expect(window.location.search).toBe('?rocket=161'); // the deep link is kept
});

it('makes exactly one rockets and one filtered launches request for a deep link, even under StrictMode', async () => {
  window.history.replaceState(null, '', '/?rocket=161');
  const { calls } = installFetch({ byRocket: { 161: [rawLaunch(7)] } });
  render(<StrictMode><Provider store={createStore()}><App /></Provider></StrictMode>);
  await findRows(1);
  const launches = launchCalls(calls);
  expect(launches).toHaveLength(1);
  expect(launches[0].searchParams.get('rocket__configuration__id')).toBe('161');
  expect(calls.filter((u) => u.pathname.includes('launcher_configurations'))).toHaveLength(1);
  expect(window.location.search).toBe('?rocket=161');
});

it('shows cached rows after a reload under StrictMode when the network data is unchanged', async () => {
  installFetch({ total: 9 });
  const first = createStore();
  await first.dispatch(selectRocket('all'));
  const cache = first.getState().cache; // what a reload would restore
  render(<StrictMode><Provider store={createStore({ cache })}><App /></Provider></StrictMode>);
  await findRows(3);
  await waitFor(() => expect(screen.queryByText('Loading launches')).not.toBeInTheDocument());
  expect(screen.getAllByRole('row').filter((r) => r.getAttribute('aria-hidden') === 'true')).toHaveLength(0);
});

it('ignores a second click while a page is loading (one request per page)', async () => {
  const gate = (await import('./helpers.js')).deferred();
  const { impl, calls } = installFetch({ total: 40 });
  const real = impl.getMockImplementation();
  impl.mockImplementation(async (url, o) => {
    if (url.includes('offset=3')) await gate.promise; // keep page 2 in flight
    return real(url, o);
  });
  renderApp();
  await findRows(3);
  const btn = screen.getByRole('button', { name: 'Load more launches' });
  await userEvent.click(btn);
  await userEvent.click(btn); // second click while loading
  gate.resolve();
  await findRows(6);
  expect(launchCalls(calls).filter((u) => u.searchParams.get('offset') === '3')).toHaveLength(1);
  expect(launchCalls(calls).filter((u) => u.searchParams.get('offset') === '6')).toHaveLength(0);
});

it('holds the retry button until the API throttle window has passed', async () => {
  const { impl } = installFetch({ fail: () => json({ detail: 'Request was throttled. Expected available in 737 seconds.' }, 429) });
  renderApp();
  const button = await screen.findByRole('button', { name: 'Try again' }); // the name stays constant while it counts down
  expect(button).toHaveTextContent(/Try again in 12:1\d/);
  expect(button).toHaveAttribute('aria-disabled', 'true');
  const before = impl.mock.calls.length;
  await userEvent.click(button);
  expect(impl.mock.calls.length).toBe(before); // clicking while it counts down does not hit the API
});

it('moves focus to a stable element instead of dropping it to <body>', async () => {
  const { impl } = installFetch({ total: 40 });
  const real = impl.getMockImplementation();
  let fail = true;
  impl.mockImplementation((url, o) => (fail && url.includes('offset=3') ? Promise.resolve(json({}, 500)) : real(url, o)));
  renderApp();
  await findRows(3);
  const loadMore = screen.getByRole('button', { name: 'Load more launches' });
  loadMore.focus();
  await userEvent.keyboard('{Enter}');
  // the failed page replaces the button; focus must be on the footer, then on retry it stays inside it
  const retry = await screen.findByRole('button', { name: 'Try again' });
  fail = false;
  retry.focus();
  await userEvent.keyboard('{Enter}');
  await findRows(6);
  expect(document.activeElement).not.toBe(document.body);
});

it('keeps focus on the Load more button while a page is loading', async () => {
  installFetch({ total: 40 });
  renderApp();
  await findRows(3);
  const btn = screen.getByRole('button', { name: 'Load more launches' });
  btn.focus();
  await userEvent.keyboard('{Enter}');
  expect(document.activeElement).not.toBe(document.body);
  await findRows(6);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Load more launches' }));
});

it('retries automatically when the connection comes back after a network failure', async () => {
  const { impl } = installFetch();
  const real = impl.getMockImplementation();
  let offline = true;
  impl.mockImplementation((url, o) => (offline && url.includes('/launches/') ? Promise.reject(new TypeError('Failed to fetch')) : real(url, o)));
  renderApp();
  expect(await screen.findByText("Can't reach the launch API")).toBeInTheDocument();
  offline = false;
  act(() => { window.dispatchEvent(new Event('online')); });
  await findRows(3);
});

describe('saved results after a failed background refresh', () => {
  const setup = async () => {
    const { impl } = installFetch({ byRocket: { 161: [rawLaunch(50)] } });
    const real = impl.getMockImplementation();
    let down = false;
    impl.mockImplementation((url, o) => (down && url.includes('/launches/') ? Promise.resolve(json({}, 503)) : real(url, o)));
    renderApp();
    await findRows(3);
    const select = screen.getByLabelText('Rocket');
    await waitFor(() => expect(within(select).getAllByRole('option').length).toBe(14));
    await userEvent.selectOptions(select, '161');
    await findRows(1);
    down = true;
    await userEvent.selectOptions(select, 'all'); // cached page 1 returns instantly, the refresh fails
    await findRows(3);
    return { setDown: (v) => { down = v; } };
  };

  it('keeps cached rows, shows the banner and announces it in the live region', async () => {
    await setup();
    expect(await screen.findAllByText(/Showing saved results/)).toHaveLength(2); // visible banner + polite live region
  });

  it('offers Retry, which refreshes the rows and clears the banner while keeping focus in the page', async () => {
    const { setDown } = await setup();
    setDown(false);
    await userEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(/Showing saved results/)).not.toBeInTheDocument());
    expect(document.activeElement).not.toBe(document.body);
  });

  it('retries by itself when the connection returns', async () => {
    const { setDown } = await setup();
    await screen.findByRole('button', { name: 'Retry' });
    setDown(false);
    act(() => { window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(screen.queryByText(/Showing saved results/)).not.toBeInTheDocument());
  });
});

it('uses singular copy and one number format for counts', async () => {
  installFetch({ byRocket: { 161: [rawLaunch(7)], all: Array.from({ length: 1234 }, (_, i) => rawLaunch(i)) } });
  renderApp();
  await findRows(3);
  expect(screen.getByText('1,234 launches')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('3 of 1,234 launches loaded');
  const select = screen.getByLabelText('Rocket');
  await waitFor(() => expect(within(select).getAllByRole('option').length).toBe(14));
  await userEvent.selectOptions(select, '161');
  await findRows(1);
  expect(screen.getByText('1 launch')).toBeInTheDocument();
  expect(await screen.findByText(/reached the end · 1 launch$/)).toBeInTheDocument();
});

it('falls back to a Load more button when IntersectionObserver is unavailable', async () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  vi.resetModules();
  installFetch({ total: 40 });
  const { default: FreshApp } = await import('../src/App.jsx');
  const { createStore: fresh } = await import('../src/store/store.js');
  render(<Provider store={fresh()}><FreshApp /></Provider>);
  await findRows(3);
  for (let i = 0; i < 9; i++) {
    await userEvent.click(await screen.findByRole('button', { name: 'Load more launches' }));
    await findRows(3 * (i + 2));
  }
  expect(screen.getByRole('button', { name: 'Load more launches' })).toBeInTheDocument(); // still a button at page 11
});
