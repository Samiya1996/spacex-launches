// Headless screenshot matrix + console log for the council. Usage:
//   npm run build && node scripts/capture.mjs <outDir> [--live]
// Default mode replays recorded API responses (tests/fixtures) so the matrix never exhausts the
// public API's ~15 requests/hour limit. `--live` captures only the populated state against the real API.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const outDir = process.argv[2] || 'screens';
const live = process.argv.includes('--live');
const PORT = 4180;
const BASE = `http://localhost:${PORT}/`;
const recorded = JSON.parse(readFileSync('tests/fixtures/launches-recorded.json', 'utf8'));
const rockets = JSON.parse(readFileSync('tests/fixtures/rockets-recorded.json', 'utf8'));

const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
const longText = 'Starlink Group 12-345 with an extremely long mission designation that must wrap '.repeat(2) + 'SUPERCALIFRAGILISTICEXPIALIDOCIOUS_UNBROKEN_TOKEN_1234567890';
const longLaunch = (i) => {
  const l = structuredClone(recorded.results[i]);
  l.mission.name = longText;
  l.mission.description = 'A very long mission description. '.repeat(40);
  l.rocket.configuration.full_name = 'Falcon 9 Block 5 Extended Capacity Experimental Variant';
  return l;
};

const pageOf = (r) => {
  const o = Number(new URL(r.request().url()).searchParams.get('offset') || 0);
  return recorded.results.slice(o, o + 3);
};
const rocketOf = (r) => new URL(r.request().url()).searchParams.get('rocket__configuration__id');
const LAUNCHES = /launches\/\?/;
const select = (page, id) => page.selectOption('#rocket-filter', id);

// Each state sets up routes and may return an `after(page)` step that drives the UI before the screenshot.
const rocketsDown = (page) => page.route(/launcher_configurations/, (r) => r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
const states = {
  loading: (page) => page.route(LAUNCHES, () => {}), // never resolves -> skeleton
  empty: (page) => page.route(LAUNCHES, (r) => json(r, { count: 0, results: [] })),
  error: (page) => page.route(LAUNCHES, (r) => json(r, { detail: 'Request was throttled. Expected available in 737 seconds.' }, 429)),
  populated: (page) => page.route(LAUNCHES, (r) => json(r, { count: 754, results: pageOf(r) })),
  'long-content': (page) => page.route(LAUNCHES, (r) => json(r, { count: 9, results: [0, 1, 2].map(longLaunch) })),
  'single-launch': async (page) => {
    await page.route(LAUNCHES, (r) => json(r, rocketOf(r) ? { count: 1, results: recorded.results.slice(0, 1) } : { count: 754, results: pageOf(r) }));
    return async (p) => { await select(p, '161'); await p.waitForSelector('.footer__text'); };
  },
  'rockets-error': async (page) => {
    await page.route(LAUNCHES, (r) => json(r, { count: 754, results: pageOf(r) }));
    await rocketsDown(page); // registered last, so it wins over the generic rockets route below
  },
  'end-of-list': (page) => page.route(LAUNCHES, (r) => json(r, { count: 3, results: pageOf(r) })),
  'loading-more': async (page) => {
    await page.route(LAUNCHES, (r) => (new URL(r.request().url()).searchParams.get('offset') === '0' ? json(r, { count: 754, results: pageOf(r) }) : undefined));
    return (p) => p.getByRole('button', { name: 'Load more launches' }).click();
  },
  'filter-empty': async (page) => {
    await page.route(LAUNCHES, (r) => json(r, rocketOf(r) ? { count: 0, results: [] } : { count: 754, results: pageOf(r) }));
    return async (p) => { await select(p, '463'); };
  },
  'stale-banner': async (page) => {
    let down = false;
    await page.route(LAUNCHES, (r) => {
      if (down) return r.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' }, body: '{}' });
      return json(r, rocketOf(r) ? { count: 1, results: recorded.results.slice(0, 1) } : { count: 754, results: pageOf(r) });
    });
    return async (p) => {
      await select(p, '161'); // loads and caches the filtered page
      await p.waitForSelector('tbody tr:not([aria-hidden])');
      down = true; // from now on every refresh fails
      await select(p, 'all'); // cached rows return instantly, the refresh fails -> banner
      await p.locator('.banner').waitFor();
    };
  },
};
const viewports = { 1440: [1440, 900], 768: [768, 1024], 375: [375, 812] };

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch { /* server not up yet */ } await sleep(200); }
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const index = ['| file | route | viewport | theme | state |', '|---|---|---|---|---|'];
  const log = [];
  const stateList = live ? ['populated'] : Object.keys(states);

  for (const [w, [W, H]] of Object.entries(viewports)) for (const theme of ['light', 'dark']) for (const state of stateList) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: theme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const tag = `${state}/${w}/${theme}`;
    let after;
    const expected = ['error', 'stale-banner', 'rockets-error'].includes(state); // these states inject failures on purpose
    page.on('console', (m) => m.type() === 'error' && !expected && log.push(`[console.error] ${tag}: ${m.text()}`));
    page.on('pageerror', (e) => log.push(`[pageerror] ${tag}: ${e.message}`));
    page.on('requestfailed', (r) => log.push(`[requestfailed] ${tag}: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => r.status() >= 400 && !expected && log.push(`[http ${r.status()}] ${tag}: ${r.url()}`));
    if (!live) {
      await page.route(/launcher_configurations/, (r) => json(r, rockets));
      after = await states[state](page);
    }
    await page.goto(BASE);
    if (state === 'loading') await sleep(400);
    else await page.waitForLoadState('networkidle').then(() => sleep(300));
    if (typeof after === 'function') await after(page).then(() => sleep(500));
    const file = `launches__${state}__${w}__${theme}${live ? '__live' : ''}.png`;
    await page.screenshot({ path: `${outDir}/${file}`, fullPage: true });
    index.push(`| ${file} | / | ${W}x${H} | ${theme} | ${state} |`);
    await ctx.close();
  }
  writeFileSync(`${outDir}/index.md`, index.join('\n') + '\n');
  writeFileSync(`${outDir}/console.log`, (log.length ? log : ['(no console errors or failed requests)']).join('\n') + '\n');
  await browser.close();
  console.log(`wrote ${index.length - 2} screenshots to ${outDir}; ${log.length} log lines`);
} finally {
  server.kill();
}
