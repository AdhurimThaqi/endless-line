import { expect, test } from '@playwright/test';

// F1 + F2: start screen, loading, feature detection, errors and the 3D fallback.

const CDN_HOSTS = /aframe\.io|cdn\.jsdelivr\.net/;
const LOAD_TIMEOUT = { timeout: 30_000 };

const startAr = (page) => page.getByRole('button', { name: 'Start AR' });
const view3dLink = (page) => page.getByRole('button', { name: 'No ticket? View in 3D' });

// Some test browsers (Playwright's WebKit on Windows) have no camera API; the app then offers
// "View in 3D" instead of "Start AR", which is correct, so camera-only tests skip there.
async function skipWithoutCamera(page) {
  const camera = await page.evaluate(() => typeof navigator.mediaDevices?.getUserMedia === 'function');
  test.skip(!camera, 'this browser has no camera API');
}

/** Opens the 3D view from whichever button the start screen offers. */
async function open3d(page) {
  await page.locator('#view-3d-link:not([hidden]), #view-3d:not([hidden])').click(LOAD_TIMEOUT);
  await expect(page.locator('#hint')).toHaveText('Drag to look around', LOAD_TIMEOUT);
}

async function trainIsLoaded(page) {
  return page.evaluate(() => !!document.querySelector('#train')?.getObject3D('mesh'));
}

test.describe('F1 · first impression & loading', () => {
  test('title, description and share tags are set', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Endless Line');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Endless Line');
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', /Swiss rail/);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', './favicon.svg');
  });

  test('logo and title show within 1 s, before any script finishes', async ({ page }) => {
    await page.route(CDN_HOSTS, () => {}); // libraries never arrive
    await page.route('**/vendor/**', () => {});
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('h1')).toBeVisible({ timeout: 1000 });
    await expect(page.locator('h1')).toHaveText('Endless Line');
    await expect(page.locator('.logo')).toBeVisible();
    await expect(page.locator('#status')).toHaveText(/Loading/);
  });

  test('buttons wait until the scene and first train are loaded', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#start-ar:not([hidden]), #view-3d:not([hidden])')).toBeEnabled(LOAD_TIMEOUT);
    await expect(page.locator('#loader')).toBeHidden();
    expect(await page.evaluate(() => document.querySelector('a-scene').hasLoaded)).toBe(true);
  });
});

test.describe('F2 · start, permissions, errors & fallback', () => {
  test('with camera support: Start AR plus the 3D link, and why the camera is needed', async ({ page }) => {
    await page.goto('/');
    await skipWithoutCamera(page);
    await expect(startAr(page)).toBeVisible();
    await expect(view3dLink(page)).toBeVisible();
    await expect(page.locator('#mode-note')).toHaveText(/camera is used to find the ticket/);
  });

  test('the camera does not start before the tap', async ({ page }) => {
    await page.addInitScript(() => {
      window.__cameraCalls = 0;
      if (!navigator.mediaDevices?.getUserMedia) return;
      const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = (...args) => {
        window.__cameraCalls += 1;
        return original(...args);
      };
    });
    await page.goto('/');
    await skipWithoutCamera(page);
    await expect(startAr(page)).toBeEnabled(LOAD_TIMEOUT);
    expect(await page.evaluate(() => window.__cameraCalls)).toBe(0);
  });

  test('without a camera API: only "View in 3D" is offered', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined });
    });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'View in 3D', exact: true })).toBeEnabled(LOAD_TIMEOUT);
    await expect(startAr(page)).toBeHidden();
    await expect(page.locator('#mode-note')).toHaveText(/can't use the camera/);
  });

  test('without WebGL: a clear message instead of a broken page', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        return /webgl/i.test(type) ? null : original.call(this, type, ...rest);
      };
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: "This browser can't show 3D" })).toBeVisible();
  });

  test('camera denied: human message, then "View in 3D" works', async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.mediaDevices) return;
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await page.goto('/');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    await expect(page.getByRole('heading', { name: 'Camera access is blocked' })).toBeVisible();
    await expect(page.getByText('Website Settings → Camera → Allow')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

    await page.getByRole('button', { name: 'View in 3D' }).click();
    await expect(page.locator('#hint')).toHaveText('Drag to look around', LOAD_TIMEOUT);
    expect(await page.evaluate(() => document.querySelector('a-scene').dataset.mode)).toBe('fallback');
    expect(await page.locator('video').count()).toBe(0);
    expect(await trainIsLoaded(page)).toBe(true);
  });

  test('libraries unreachable (offline): message and Reload', async ({ page }) => {
    await page.route(CDN_HOSTS, (route) => route.abort());
    await page.route('**/vendor/**', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByRole('heading', { name: "Couldn't load the trains" })).toBeVisible(LOAD_TIMEOUT);
    await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
  });

  test('broken model file: message and Reload', async ({ page }) => {
    await page.route('**/*.glb', (route) => route.fulfill({ status: 404, body: 'not found' }));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: "Couldn't load the trains" })).toBeVisible(LOAD_TIMEOUT);
    await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
  });
});

test.describe('F2 · 3D fallback', () => {
  test('opens from the start screen and shows the same train', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect(page.locator('#start-screen')).toBeHidden();
    expect(await trainIsLoaded(page)).toBe(true);
    await expect(page.locator('.hud-legal')).toBeVisible();
  });

  test('dragging turns the scene', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const yaw = () => page.evaluate(() => document.querySelector('#content').object3D.rotation.y);
    const before = await yaw();
    const box = await page.locator('a-scene canvas').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 150, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect(await yaw()).toBeGreaterThan(before);
  });
});

test.describe('F3 · the endless loop', () => {
  test('the ∞ track is built: rails, sleepers, viaduct with arches and piers', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const parts = await page.evaluate(() => {
      const names = [];
      document.querySelector('#track').object3D.traverse((node) => node.geometry && names.push(node.name));
      return names;
    });
    expect(parts).toEqual(
      expect.arrayContaining(['rail-left', 'rail-right', 'sleepers', 'embankment', 'viaduct', 'arches', 'piers']),
    );
  });

  test('the train drives along the track and its wheels turn', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const sample = () =>
      page.evaluate(() => {
        const train = document.querySelector('#train');
        let wheel = null;
        train.object3D.traverse((node) => {
          if (!wheel && /^wheel/.test(node.name)) wheel = node.rotation.x;
        });
        return { position: train.object3D.position.toArray(), u: train.components['follow-track'].u, wheel };
      });
    const before = await sample();
    await page.waitForTimeout(600);
    const after = await sample();
    expect(after.u).not.toBe(before.u);
    expect(Math.hypot(...after.position.map((v, i) => v - before.position[i]))).toBeGreaterThan(0.005);
    expect(after.wheel).not.toBe(before.wheel);
  });
});

test.describe('F4 · timeline', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });
  const era = (page) => page.evaluate(() => document.querySelector('#train').components['era-train'].current);
  const meshes = (page) =>
    page.evaluate(() => document.querySelector('#train').object3D.children.filter((c) => c.visible).length);

  test('five stops with year labels, starting in 1902', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect(slider(page)).toBeVisible();
    await expect(slider(page)).toHaveAttribute('max', '4');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', '1902 · A 3/5');
    await expect(page.locator('#timeline-labels li')).toHaveText(['1902', '1919', '1964', '1992', '2019']);
    await expect(page.locator('#era-year')).toHaveText('1902');
  });

  test('the other four trains are preloaded in the background', async ({ page }) => {
    const glbs = new Set();
    page.on('requestfinished', (request) => /\.glb$/.test(request.url()) && glbs.add(request.url()));
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => glbs.size, LOAD_TIMEOUT).toBe(5);
  });

  test('picking an era swaps the train, year and mood; the train keeps moving', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const u = () => page.evaluate(() => document.querySelector('#train').components['follow-track'].u);
    const before = await u();
    await slider(page).fill('2');
    await expect(page.locator('#era-year')).toHaveText('1964');
    await expect(page.locator('#era-name')).toHaveText('Re 4/4 II');
    await expect.poll(() => era(page), LOAD_TIMEOUT).toBe(2);
    await expect
      .poll(() => page.evaluate(() => document.querySelector('a-scene').components['era-mood'].uniform.value))
      .toBeCloseTo(0.6, 2);
    expect(await u()).not.toBe(before);
    expect(await meshes(page)).toBe(1);
  });

  test('fast dragging ends on the last picked era, with exactly one train', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    for (const value of ['1', '3', '4', '2', '1', '4']) await slider(page).fill(value);
    await expect.poll(() => era(page), LOAD_TIMEOUT).toBe(4);
    await page.waitForTimeout(700); // let the last swap finish
    expect(await meshes(page)).toBe(1);
    const scale = await page.evaluate(() => document.querySelector('#train').getObject3D('mesh').scale.x);
    expect(scale).toBeCloseTo(1, 5);
    await expect(page.locator('#era-year')).toHaveText('2019');
  });

  test('Play moves on to the next era by itself; the slider stops it', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const play = page.locator('#timeline-play');
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#era-year')).toHaveText('1919', { timeout: 7000 });
    await slider(page).fill('3');
    await expect(play).toHaveAttribute('aria-pressed', 'false');
  });
});
