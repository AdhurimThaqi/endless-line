import { expect, test } from '@playwright/test';

// Library loading (A-Frame + MindAR, CDN first, local copy as backup).
// The app starts loading on page open, so every route is set up before navigating.

const CDN_HOSTS = /aframe\.io|cdn\.jsdelivr\.net/;
const MINDAR = '**/*mindar-image-aframe*';

const open = (page) => page.goto('/?debug');
const loadLibraries = (page) => page.evaluate(() => window.__endless.loadLibraries());
const tryLoadLibraries = (page) =>
  page.evaluate(() =>
    window.__endless.loadLibraries().then(
      () => 'resolved',
      (error) => error.message,
    ),
  );
const scriptCounts = (page) =>
  page.evaluate(() => ({
    aframe: document.querySelectorAll('script[src$="aframe.min.js"], script[src$="aframe-1.6.0.min.js"]').length,
    mindar: document.querySelectorAll('script[src*="mindar"]').length,
  }));

// "already registered" is thrown, so it shows up as a page error, not a console message.
function collectErrors(page) {
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('shows the start screen', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Endless Line');
  await expect(page.locator('h1')).toHaveText('Endless Line');
});

test('registers A-Frame and MindAR from the CDN', async ({ page }) => {
  await open(page);
  await loadLibraries(page);
  const result = await page.evaluate(() => ({
    version: AFRAME.version,
    system: !!AFRAME.systems['mindar-image-system'],
    target: !!AFRAME.components['mindar-image-target'],
    vendorScripts: document.querySelectorAll('script[src^="/vendor/"]').length,
  }));
  expect(result).toEqual({ version: '1.6.0', system: true, target: true, vendorScripts: 0 });
});

test('falls back to local copies when the CDN is blocked', async ({ page }) => {
  await page.route(CDN_HOSTS, (route) => route.abort());
  await open(page);
  await loadLibraries(page);
  const result = await page.evaluate(() => ({
    system: !!AFRAME.systems['mindar-image-system'],
    vendorScripts: document.querySelectorAll('script[src^="/vendor/"]').length,
  }));
  expect(result).toEqual({ system: true, vendorScripts: 2 });
});

test('rejects when all sources fail', async ({ page }) => {
  await page.route(CDN_HOSTS, (route) => route.abort());
  await page.route('**/vendor/**', (route) => route.abort());
  await open(page);
  expect(await tryLoadLibraries(page)).toMatch(/^Could not load/);
});

test('loads libraries once', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  await page.evaluate(() =>
    Promise.all([window.__endless.loadLibraries(), window.__endless.loadLibraries()]),
  );
  expect(await scriptCounts(page)).toEqual({ aframe: 1, mindar: 1 });
  expect(errors.filter((e) => e.includes('already registered'))).toEqual([]);
});

test('retries after MindAR failed without loading A-Frame twice', async ({ page }) => {
  const errors = collectErrors(page);
  const blockMindAR = (route) => route.abort();
  await page.route(MINDAR, blockMindAR);
  await open(page);
  expect(await tryLoadLibraries(page)).toMatch(/^Could not load/);

  await page.unroute(MINDAR, blockMindAR);
  await loadLibraries(page);
  const system = await page.evaluate(() => !!AFRAME.systems['mindar-image-system']);
  expect(system).toBe(true);
  expect((await scriptCounts(page)).aframe).toBe(1);
  expect(errors.filter((e) => e.includes('already registered'))).toEqual([]);
});
