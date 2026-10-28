import { expect, test } from '@playwright/test';

const CDN_HOSTS = /aframe\.io|cdn\.jsdelivr\.net/;

const loadLibraries = (page) => page.evaluate(() => window.__imtech.loadLibraries());

// "already registered" is thrown, so it shows up as a page error, not a console message.
function collectErrors(page) {
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?debug');
});

test('shows the start screen', async ({ page }) => {
  await expect(page).toHaveTitle('ImTech Unfolded');
  await expect(page.locator('h1')).toHaveText('ImTech Unfolded');
});

test('registers A-Frame and MindAR from the CDN', async ({ page }) => {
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
  const message = await page.evaluate(() =>
    window.__imtech.loadLibraries().then(
      () => 'resolved',
      (error) => error.message,
    ),
  );
  expect(message).toMatch(/^Could not load/);
});

test('loads libraries once', async ({ page }) => {
  const errors = collectErrors(page);
  await page.evaluate(() =>
    Promise.all([window.__imtech.loadLibraries(), window.__imtech.loadLibraries()]),
  );
  const counts = await page.evaluate(() => ({
    aframe: document.querySelectorAll('script[src$="aframe.min.js"], script[src$="aframe-1.6.0.min.js"]').length,
    mindar: document.querySelectorAll('script[src*="mindar"]').length,
  }));
  expect(counts).toEqual({ aframe: 1, mindar: 1 });
  expect(errors.filter((e) => e.includes('already registered'))).toEqual([]);
});

test('retries after MindAR failed without loading A-Frame twice', async ({ page }) => {
  const errors = collectErrors(page);
  const blockMindAR = (route) => route.abort();
  await page.route('**/*mindar-image-aframe*', blockMindAR);
  const first = await page.evaluate(() =>
    window.__imtech.loadLibraries().then(
      () => 'resolved',
      (error) => error.message,
    ),
  );
  expect(first).toMatch(/^Could not load/);

  await page.unroute('**/*mindar-image-aframe*', blockMindAR);
  await loadLibraries(page);
  const result = await page.evaluate(() => ({
    aframe: document.querySelectorAll('script[src$="aframe.min.js"], script[src$="aframe-1.6.0.min.js"]').length,
    system: !!AFRAME.systems['mindar-image-system'],
  }));
  expect(result).toEqual({ aframe: 1, system: true });
  expect(errors.filter((e) => e.includes('already registered'))).toEqual([]);
});
