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
  return page.evaluate(() => !!document.querySelector('#train')?.components['train-consist']?.cars[0]?.group);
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


// Helpers for the coupled train (train-consist on #train).
const consistCars = (page) =>
  page.evaluate(() =>
    document
      .querySelector('#train')
      .components['train-consist'].cars.filter((c) => c.phase !== 'gone')
      .map((c) => ({ era: c.era, phase: c.phase, size: c.size.value })),
  );
const settled = (cars, count) =>
  cars.length === count && cars.every((c) => c.phase === 'coupled' && c.size > 0.99);
const modelsLoaded = (page) =>
  page.evaluate(() => document.querySelector('#train').components['train-consist'].loaded.size);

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
        const consist = document.querySelector('#train').components['train-consist'];
        const group = consist.cars[0].group;
        let wheel = null;
        group.traverse((node) => {
          if (wheel === null && /^wheel/.test(node.name)) wheel = node.rotation.x;
        });
        return { position: group.position.toArray(), u: consist.anchorU, wheel };
      });
    const before = await sample();
    // Wait for movement rather than a fixed time: slow test browsers render few frames.
    await expect
      .poll(async () => {
        const after = await sample();
        return Math.hypot(...after.position.map((v, i) => v - before.position[i])) > 0.005;
      }, LOAD_TIMEOUT)
      .toBe(true);
    const after = await sample();
    expect(after.u).not.toBe(before.u);
    expect(after.wheel).not.toBe(before.wheel);
  });
});

test.describe('F4 · timeline and the coupled train', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  test('five stops with year labels, starting in 1902 with the steam engine alone', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect(slider(page)).toBeVisible();
    await expect(slider(page)).toHaveAttribute('max', '4');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', '1902 · A 3/5');
    await expect(page.locator('#timeline-labels li')).toHaveText(['1902', '1919', '1964', '1992', '2019']);
    await expect(page.locator('#era-year')).toHaveText('1902');
    expect(settled(await consistCars(page), 1)).toBe(true);
  });

  test('the other four trains are preloaded in the background', async ({ page }) => {
    const glbs = new Set();
    page.on('requestfinished', (request) => /\.glb$/.test(request.url()) && glbs.add(request.url()));
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => glbs.size, LOAD_TIMEOUT).toBe(5);
    await expect.poll(() => modelsLoaded(page), LOAD_TIMEOUT).toBe(5);
  });

  test('slider forward couples locomotives, newest in front; the train keeps moving', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const u = () => page.evaluate(() => document.querySelector('#train').components['train-consist'].anchorU);
    const before = await u();
    await slider(page).fill('2');
    await expect(page.locator('#era-year')).toHaveText('1964');
    await expect(page.locator('#era-name')).toHaveText('Re 4/4 II');
    await expect.poll(async () => settled(await consistCars(page), 3), LOAD_TIMEOUT).toBe(true);
    const arcs = await page.evaluate(() => {
      const consist = document.querySelector('#train').components['train-consist'];
      return consist.cars.filter((c) => c.phase !== 'gone').map((c) => [c.era, consist.arcOf(c)]);
    });
    const order = [...arcs].sort((a, b) => b[1] - a[1]).map(([era]) => era);
    expect(order).toEqual([2, 1, 0]); // front to back
    expect(await u()).not.toBe(before);
  });

  test('colour mood: the scene follows the era, each locomotive keeps its own', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    await expect
      .poll(() => page.evaluate(() => document.querySelector('a-scene').components['era-mood'].uniform.value))
      .toBeCloseTo(1, 2);
    await expect.poll(async () => settled(await consistCars(page), 5), LOAD_TIMEOUT).toBe(true);
    const saturations = await page.evaluate(() =>
      document.querySelector('#train').components['train-consist'].cars.map((c) => c.group.userData.saturation.value),
    );
    expect(saturations).toEqual([0.15, 0.35, 0.6, 0.85, 1]);
  });

  test('slider back uncouples the front locomotive', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('2');
    await expect.poll(async () => settled(await consistCars(page), 3), LOAD_TIMEOUT).toBe(true);
    await slider(page).fill('1');
    await expect.poll(async () => settled(await consistCars(page), 2), LOAD_TIMEOUT).toBe(true);
  });

  test('reversing a coupling midway continues smoothly', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => modelsLoaded(page), LOAD_TIMEOUT).toBe(5);
    await slider(page).fill('1');
    // Reverse once the new locomotive is clearly growing (not after a fixed time: frame rates vary).
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelector('#train').components['train-consist'].cars[1]?.size.value ?? 0),
      )
      .toBeGreaterThan(0.3);
    await slider(page).fill('0');
    const sizes = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const consist = document.querySelector('#train').components['train-consist'];
          const values = [];
          const read = () => {
            const car = consist.cars.find((c) => c.era === 1);
            values.push({ size: car ? car.size.value : 0, time: consist.time });
            if (values.length < 20) requestAnimationFrame(read);
            else resolve(values);
          };
          read();
        }),
    );
    expect(sizes[0].size).toBeGreaterThan(0.1); // it had really started growing: no jump back to 0
    // Smooth = bounded speed, measured on the train's own clock (frame rates vary between browsers).
    // A spring shrinking over 0.8 s peaks at ≈ 3 size/s; a jump to 0 within one frame would be ≫ 10.
    for (let i = 1; i < sizes.length; i++) {
      const dt = sizes[i].time - sizes[i - 1].time;
      if (dt > 0) expect(Math.abs(sizes[i].size - sizes[i - 1].size) / dt).toBeLessThan(5);
    }
    await expect.poll(async () => settled(await consistCars(page), 1), LOAD_TIMEOUT).toBe(true);
  });

  test('a preloaded locomotive joins without a "Loading train…" status', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => modelsLoaded(page), LOAD_TIMEOUT).toBe(5);
    await slider(page).fill('1');
    expect(await page.locator('#era-status').isVisible()).toBe(false);
    await expect.poll(async () => settled(await consistCars(page), 2), LOAD_TIMEOUT).toBe(true);
    expect(await page.locator('#era-status').isVisible()).toBe(false);
  });

  test('fast dragging settles on the last value', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    for (const value of ['1', '3', '4', '2', '1', '4']) await slider(page).fill(value);
    await expect.poll(async () => settled(await consistCars(page), 5), LOAD_TIMEOUT).toBe(true);
    await expect(page.locator('#era-year')).toHaveText('2019');
  });

  test('coupled cars never overlap', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    await expect.poll(async () => settled(await consistCars(page), 5), LOAD_TIMEOUT).toBe(true);
    const gaps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const consist = document.querySelector('#train').components['train-consist'];
          const result = [];
          const read = () => {
            const cars = [...consist.cars].sort((a, b) => a.era - b.era);
            for (let i = 1; i < cars.length; i++) {
              result.push({
                arc: consist.arcOf(cars[i]) - consist.arcOf(cars[i - 1]),
                chord: cars[i].group.position.distanceTo(cars[i - 1].group.position),
              });
            }
            if (result.length < 120) requestAnimationFrame(read);
            else resolve(result);
          };
          read();
        }),
    );
    for (const { arc, chord } of gaps) {
      expect(arc).toBeGreaterThanOrEqual(0.2);
      expect(chord).toBeGreaterThan(0.18);
    }
  });

  test('a car that is no longer wanted never appears', async ({ page }) => {
    await page.route('**/giruno*.glb', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      await route.continue();
    });
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    await slider(page).fill('0');
    await page.waitForTimeout(4500);
    expect(settled(await consistCars(page), 1)).toBe(true);
  });

  test('a late model never leaves a hole: cars ahead of it wait', async ({ page }) => {
    await page.route('**/krokodil*.glb', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    // While the Krokodil (era 1) is still loading, no locomotive ahead of it may show up.
    const shownAhead = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const consist = document.querySelector('#train').components['train-consist'];
          let seen = false;
          const read = () => {
            const kroko = consist.cars.find((c) => c.era === 1);
            if (kroko?.group) return resolve(seen);
            seen ||= consist.cars.some((c) => c.era > 1 && c.group?.visible && c.size.value > 0.01);
            requestAnimationFrame(read);
          };
          read();
        }),
    );
    expect(shownAhead).toBe(false);
    await expect(page.locator('#era-status')).toBeVisible(); // still "Loading train…"
    await expect.poll(async () => settled(await consistCars(page), 5), LOAD_TIMEOUT).toBe(true);
    await expect(page.locator('#era-status')).toBeHidden();
  });

  test('a rebuilt scene keeps the train length, without animating it in', async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.mediaDevices) return;
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await expect(startAr(page)).toBeEnabled(LOAD_TIMEOUT);
    await page.evaluate(() => window.__endless.state.setEra(3));
    await startAr(page).click();
    await page.getByRole('button', { name: 'View in 3D' }).click();
    await expect(page.locator('#hint')).toHaveText('Drag to look around', LOAD_TIMEOUT);
    const cars = await consistCars(page);
    expect(cars.map((c) => c.era)).toEqual([0, 1, 2, 3]);
    expect(settled(cars, 4)).toBe(true);
  });

  test('rebuilding the view stops Play, so the new scene and the timeline agree', async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.mediaDevices) return;
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await expect(startAr(page)).toBeEnabled(LOAD_TIMEOUT);
    await startAr(page).click();
    await page.evaluate(() => document.getElementById('timeline-play').click());
    await page.getByRole('button', { name: 'View in 3D' }).click();
    await expect(page.locator('#hint')).toHaveText('Drag to look around', LOAD_TIMEOUT);
    await expect(page.locator('#timeline-play')).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(5500); // longer than one Play step
    const { index, length } = await page.evaluate(() => ({
      index: window.__endless.state.index,
      length: document.querySelector('#train').components['train-consist'].length,
    }));
    expect(length).toBe(index + 1);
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

  /** The countdown as the page shows it: slider fill, next-era segment, Play ring, highlighted label. */
  const countdown = (page) =>
    page.evaluate(() => {
      const num = (el, name) => Number(el.style.getPropertyValue(name) || 0);
      const slider = document.getElementById('timeline-slider');
      return {
        progress: num(slider, '--progress'),
        next: num(slider, '--next'),
        ring: num(document.getElementById('timeline-play'), '--ring'),
        nextLabel: document.querySelector('#timeline-labels li.is-next')?.textContent ?? null,
      };
    });

  test('Play shows a countdown towards the next era', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await page.locator('#timeline-play').click();
    await page.waitForTimeout(1500);
    const early = await countdown(page);
    expect(early.next).toBeGreaterThan(early.progress);
    expect(early.ring).toBeGreaterThan(0.2);
    expect(early.ring).toBeLessThan(0.5);
    expect(early.nextLabel).toBeNull();
    await expect.poll(async () => (await countdown(page)).nextLabel, { timeout: 5000 }).toBe('1919');
    await expect(page.locator('#era-year')).toHaveText('1919', { timeout: 3000 });
    await expect.poll(async () => (await countdown(page)).ring).toBeLessThan(0.2);
  });

  test('pausing clears the countdown', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const play = page.locator('#timeline-play');
    await play.click();
    await page.waitForTimeout(1000);
    await play.click();
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    const after = await countdown(page);
    expect(after.ring).toBe(0);
    expect(after.next).toBe(after.progress);
    expect(after.nextLabel).toBeNull();
  });

  test('Play stops at the last era and clears the countdown', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const play = page.locator('#timeline-play');
    await slider(page).fill('3');
    await play.click();
    await expect(page.locator('#era-year')).toHaveText('2019', { timeout: 7000 });
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    const after = await countdown(page);
    expect(after.ring).toBe(0);
    expect(after.next).toBe(after.progress);
    expect(after.nextLabel).toBeNull();
    await play.click(); // ride again from the start
    await expect(page.locator('#era-year')).toHaveText('1902');
    await expect(play).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('F4 · year labels above the locomotives', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  /** For each visible label: its centre-x and bottom, and its car's projected roof point. */
  const labelGeometry = (page) =>
    page.evaluate(() => {
      const scene = document.querySelector('a-scene');
      const consist = document.querySelector('#train').components['train-consist'];
      const rect = scene.canvas.getBoundingClientRect();
      const THREE = window.AFRAME.THREE;
      return [...document.querySelectorAll('.train-label:not([hidden])')].map((label) => {
        const era = Number(label.dataset.era);
        const car = consist.cars.find((c) => c.era === era);
        const point = car.group.localToWorld(new THREE.Vector3(0, car.roof, 0)).project(scene.camera);
        const box = label.getBoundingClientRect();
        return {
          text: label.textContent,
          front: label.classList.contains('is-front'),
          labelX: box.left + box.width / 2,
          carX: rect.left + ((point.x + 1) / 2) * rect.width,
        };
      });
    });

  test('a year floats above every locomotive, the front one highlighted', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('2');
    await expect.poll(async () => settled(await consistCars(page), 3), LOAD_TIMEOUT).toBe(true);
    const labels = await labelGeometry(page);
    expect(labels.map((l) => l.text).sort()).toEqual(['1902', '1919', '1964']);
    expect(labels.filter((l) => l.front).map((l) => l.text)).toEqual(['1964']);
    for (const l of labels) expect(Math.abs(l.labelX - l.carX)).toBeLessThan(60);
    const sizes = await page.evaluate(() =>
      [...document.querySelectorAll('.train-label:not([hidden])')].map((l) => ({
        front: l.classList.contains('is-front'),
        px: parseFloat(getComputedStyle(l).fontSize),
      })),
    );
    const front = sizes.find((s) => s.front).px;
    for (const s of sizes.filter((s) => !s.front)) expect(front).toBeGreaterThan(s.px); // slightly larger
    await expect(page.locator('#train-labels')).toHaveAttribute('aria-hidden', 'true');
  });

  test('labels follow the canvas when the screen size changes', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect
      .poll(async () => {
        const labels = await labelGeometry(page);
        return labels.length === 1 && Math.abs(labels[0].labelX - labels[0].carX) < 60;
      }, LOAD_TIMEOUT)
      .toBe(true);
  });

  test('a leaving locomotive takes its label with it', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('1');
    await expect.poll(async () => settled(await consistCars(page), 2), LOAD_TIMEOUT).toBe(true);
    await slider(page).fill('0');
    await expect(page.locator('.train-label:not([hidden])')).toHaveText(['1902'], LOAD_TIMEOUT);
  });
});

test.describe('F4 · steam smoke', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  const smokeSample = (page) =>
    page.evaluate(() => {
      const consist = document.querySelector('#train').components['train-consist'];
      const { smoke } = consist;
      const live = smoke.puffs.filter((p) => p.alive);
      const youngest = live.reduce((a, b) => (!a || b.age < a.age ? b : a), null);
      const chimney = consist.chimneyPoint();
      return {
        visible: smoke.object3D.children.filter((s) => s.visible && s.material.opacity > 0).length,
        distance: youngest ? youngest.origin.distanceTo(chimney) : Infinity,
        youngestAge: youngest?.age ?? Infinity,
        speed: consist.data.speed,
      };
    });

  for (const era of ['0', '4']) {
    test(`the 1902 engine smokes from its chimney (slider at ${era})`, async ({ page }) => {
      await page.goto('/');
      await open3d(page);
      await slider(page).fill(era);
      await expect.poll(async () => (await smokeSample(page)).visible, LOAD_TIMEOUT).toBeGreaterThanOrEqual(3);
      const s = await smokeSample(page);
      // Born at the chimney; the engine has moved on by at most speed × age since.
      expect(s.distance).toBeLessThan(0.02 + s.speed * s.youngestAge);
    });
  }
});
