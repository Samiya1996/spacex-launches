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

const states = {
  loading: (page) => page.route(/launches\/\?/, () => {}), // never resolves -> skeleton
  empty: (page) => page.route(/launches\/\?/, (r) => json(r, { count: 0, results: [] })),
  error: (page) => page.route(/launches\/\?/, (r) => r.fulfill({ status: 429, headers: { 'access-control-allow-origin': '*', 'retry-after': '1800' }, body: '{}' })),
  populated: (page) => page.route(/launches\/\?/, (r) => {
    const o = Number(new URL(r.request().url()).searchParams.get('offset') || 0);
    return json(r, { count: 754, results: recorded.results.slice(o, o + 3) });
  }),
  'long-content': (page) => page.route(/launches\/\?/, (r) => json(r, { count: 9, results: [0, 1, 2].map(longLaunch) })),
};
const viewports = { 1440: [1440, 900], 768: [768, 1024], 375: [375, 812] };

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE)).ok) break; } catch {} await sleep(200); }
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const index = ['| file | route | viewport | theme | state |', '|---|---|---|---|---|'];
  const log = [];
  const stateList = live ? ['populated'] : Object.keys(states);

  for (const [w, [W, H]] of Object.entries(viewports)) for (const theme of ['light', 'dark']) for (const state of stateList) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: theme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const tag = `${state}/${w}/${theme}`;
    const expected = state === 'error'; // the error state injects a 429 on purpose
    page.on('console', (m) => m.type() === 'error' && !expected && log.push(`[console.error] ${tag}: ${m.text()}`));
    page.on('pageerror', (e) => log.push(`[pageerror] ${tag}: ${e.message}`));
    page.on('requestfailed', (r) => log.push(`[requestfailed] ${tag}: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => r.status() >= 400 && !expected && log.push(`[http ${r.status()}] ${tag}: ${r.url()}`));
    if (!live) {
      await page.route(/launcher_configurations/, (r) => json(r, rockets));
      await states[state](page);
    }
    await page.goto(BASE);
    if (state === 'loading') await sleep(400);
    else await page.waitForLoadState('networkidle').then(() => sleep(300));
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
