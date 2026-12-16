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
  return page.evaluate(() => !!document.querySelector('#train')?.components['era-train']?.currentModel());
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


// Helpers for the single train (era-train on #train).
const trainInfo = (page) =>
  page.evaluate(() => {
    const train = document.querySelector('#train').components['era-train'];
    const models = train.group.children.filter((c) => c.userData.era !== undefined);
    return { current: train.current, eras: models.map((m) => m.userData.era), swapping: !!train.swap };
  });
const shows = async (page, era) => {
  const info = await trainInfo(page);
  return info.current === era && !info.swapping && info.eras.length === 1 && info.eras[0] === era;
};
const modelsLoaded = (page) =>
  page.evaluate(() => document.querySelector('#train').components['era-train'].loaded.size);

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
        const train = document.querySelector('#train').components['era-train'];
        let wheel = null;
        train.currentModel().traverse((node) => {
          if (wheel === null && /^wheel/.test(node.name)) wheel = node.rotation.x;
        });
        return { position: train.group.position.toArray(), u: train.u, wheel };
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

test.describe('F4 · timeline and one train per era', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  test('five stops with year labels, starting in 1902 with the steam engine', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect(slider(page)).toBeVisible();
    await expect(slider(page)).toHaveAttribute('max', '4');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', '1902 · A 3/5');
    await expect(page.locator('#timeline-labels li')).toHaveText(['1902', '1919', '1964', '1992', '2019']);
    await expect(page.locator('#era-year')).toHaveText('1902');
    expect(await shows(page, 0)).toBe(true);
  });

  test('the other four trains are preloaded in the background', async ({ page }) => {
    const glbs = new Set();
    // Train models only (the scenery is a GLB too).
    const isTrain = (url) => /\.glb$/.test(url) && !/scenery/.test(url);
    page.on('requestfinished', (request) => isTrain(request.url()) && glbs.add(request.url()));
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => glbs.size, LOAD_TIMEOUT).toBe(5);
    await expect.poll(() => modelsLoaded(page), LOAD_TIMEOUT).toBe(5);
  });

  test('picking an era swaps the train, year and mood; the train keeps moving', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const u = () => page.evaluate(() => document.querySelector('#train').components['era-train'].u);
    const before = await u();
    await slider(page).fill('2');
    await expect(page.locator('#era-year')).toHaveText('1964');
    await expect(page.locator('#era-name')).toHaveText('Re 4/4 II');
    await expect.poll(() => shows(page, 2), LOAD_TIMEOUT).toBe(true);
    await expect
      .poll(() => page.evaluate(() => document.querySelector('a-scene').components['era-mood'].uniforms.saturation.value))
      .toBeCloseTo(0.6, 2);
    expect(await u()).not.toBe(before);
  });

  test('the island changes with the era: chalets, overhead line, black and white 1902', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const island = () =>
      page.evaluate(() => {
        const scenery = document.querySelector('#scenery').components['track-scenery'];
        const mood = document.querySelector('a-scene').components['era-mood'].uniforms;
        if (!scenery.model) return null;
        const chalets = scenery.items.filter((i) => i.name.startsWith('chalet_') && i.object.visible).length;
        return { chalets, line: scenery.catenary?.group.visible ?? null, tone: mood.tone.value, done: scenery.items.every((i) => i.value === i.target) };
      });
    await expect.poll(island, LOAD_TIMEOUT).toMatchObject({ chalets: 1, line: false, tone: 0 });
    await slider(page).fill('3');
    await expect.poll(island, LOAD_TIMEOUT).toMatchObject({ chalets: 4, line: true, tone: 1, done: true });
  });

  test('fast dragging ends on the last picked era, with exactly one train', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    for (const value of ['1', '3', '4', '2', '3']) await slider(page).fill(value);
    await expect(page.locator('#era-year')).toHaveText('1992');
    await expect.poll(() => shows(page, 3), LOAD_TIMEOUT).toBe(true);
  });

  test('a rebuilt scene shows the current era’s train', async ({ page }) => {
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
    expect(await shows(page, 3)).toBe(true);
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
    const index = await page.evaluate(() => window.__endless.state.index);
    await expect.poll(() => shows(page, index), LOAD_TIMEOUT).toBe(true);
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

test.describe('F4 · steam smoke', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  const smokeSample = (page) =>
    page.evaluate(() => {
      const train = document.querySelector('#train').components['era-train'];
      const { smoke } = train;
      if (!smoke) return { visible: 0, alive: 0, distance: Infinity, youngestAge: Infinity, speed: 0 };
      const live = smoke.puffs.filter((p) => p.alive);
      const youngest = live.reduce((a, b) => (!a || b.age < a.age ? b : a), null);
      const chimney = train.chimneyPoint();
      return {
        visible: smoke.object3D.children.filter((s) => s.visible && s.material.opacity > 0).length,
        alive: live.length,
        distance: youngest ? youngest.origin.distanceTo(chimney) : Infinity,
        youngestAge: youngest?.age ?? Infinity,
        speed: train.data.speed,
      };
    });

  test('the 1902 engine smokes from its chimney', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(async () => (await smokeSample(page)).visible, LOAD_TIMEOUT).toBeGreaterThanOrEqual(3);
    const s = await smokeSample(page);
    // Born at the chimney; the engine has moved on by at most speed × age since.
    expect(s.distance).toBeLessThan(0.02 + s.speed * s.youngestAge);
  });

  test('the later trains make no smoke', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    await expect.poll(() => shows(page, 4), LOAD_TIMEOUT).toBe(true);
    // Puffs already in the air fade out; no new ones are born.
    await expect.poll(async () => (await smokeSample(page)).alive, { timeout: 10_000 }).toBe(0);
  });
});

test.describe('Scenery around the track', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });

  // The modelled scenery (src/assets/scenery/scenery.glb), once it has loaded.
  const scenery = (page) =>
    page.evaluate(() => {
      const model = document.querySelector('#scenery').getObject3D('mesh');
      if (!model) return null;
      const groups = model.getObjectByName('scenery').children.map((c) => c.name).sort();
      const count = (root) => {
        let n = 0;
        root.traverse((node) => {
          if (node.isMesh) n += (node.geometry.index ?? node.geometry.attributes.position).count / 3;
        });
        return n;
      };
      const materials = [];
      model.traverse((node) => node.isMesh && materials.push(...[].concat(node.material)));
      // The landmarks of all five eras, built in code next to the model (most are hidden at a time).
      const landmarks = model.children.filter((c) => c.name.startsWith('landmark-'));
      const box = new window.AFRAME.THREE.Box3().setFromObject(model);
      return {
        groups,
        trees: model.getObjectByName('trees').children.length,
        triangles: count(model.getObjectByName('scenery')),
        landmarks: landmarks.length,
        landmarkTriangles: landmarks.reduce((n, l) => n + count(l), 0),
        hasTrack: Boolean(model.getObjectByName('track')),
        centre: box.getCenter(new window.AFRAME.THREE.Vector3()).toArray(),
        moodPatched: materials.every((m) => m.userData.eraMood === true),
      };
    });

  test('the modelled island with trees, houses and a lake, within budget', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => scenery(page), LOAD_TIMEOUT).not.toBeNull();
    const s = await scenery(page);
    expect(s.groups).toEqual(['bushes', 'flowers', 'hills', 'houses', 'rocks', 'trees']);
    expect(s.trees).toBeGreaterThanOrEqual(40);
    expect(s.triangles).toBeLessThanOrEqual(15_000);
    expect(s.landmarks).toBeGreaterThanOrEqual(20);
    // All eras' landmarks together (one era's set shows at a time): road and verges, fences and
    // cows (14.12.2026); people and the raised station platforms (15.12.2026); rounder people
    // (about 250 triangles each), footpaths, supermarket, bus stop and cyclists (15.12.2026, later).
    expect(s.landmarkTriangles).toBeLessThanOrEqual(23_000); // 16.12.2026: the mountains are two massifs now
    expect(s.hasTrack).toBe(false); // the track is built in code
    // Centred on the ticket.
    expect(Math.abs(s.centre[0])).toBeLessThan(0.05);
    expect(Math.abs(s.centre[2])).toBeLessThan(0.05);
  });

  test('trees make room where they really stand (island space, whatever the view turn)', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => scenery(page), LOAD_TIMEOUT).not.toBeNull();
    const tree = () =>
      page.evaluate(() => {
        const item = document.querySelector('#scenery').components['track-scenery'].items.find((i) => i.name === 'tree_42');
        return { at: item.at, target: item.target };
      });
    // tree_42 stands by the right tunnel mouth; the 3D view starts turned by 25°, which must not matter.
    const { at } = await tree();
    expect(at[0]).toBeCloseTo(0.437, 2);
    expect(at[1]).toBeCloseTo(0.23, 2);
    await slider(page).fill('2'); // 1964: the road arrives
    await expect.poll(async () => (await tree()).target).toBe(0);
  });

  test('the scenery follows the era colour mood', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect.poll(() => scenery(page), LOAD_TIMEOUT).not.toBeNull();
    await slider(page).fill('4');
    await expect.poll(async () => (await scenery(page)).moodPatched).toBe(true);
  });
});

test.describe('F6 · info card', () => {
  const slider = (page) => page.getByRole('slider', { name: 'Era' });
  const infoButton = (page) => page.locator('#info-open');
  const card = (page) => page.getByRole('dialog', { name: /./ });

  test('an Info button opens the card for the current train', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await expect(infoButton(page)).toBeVisible();
    // Measured once the timeline has finished sliding in (mid-animation it is a hair smaller).
    const size = async () => (await infoButton(page).boundingBox()) ?? { width: 0, height: 0 };
    await expect.poll(async () => Math.min((await size()).width, (await size()).height)).toBeGreaterThanOrEqual(44);
    await infoButton(page).click();
    await expect(card(page)).toBeVisible();
    await expect(page.locator('#info-era')).toHaveAttribute('aria-label', 'Era 1 of 5, 1902');
    await expect(page.locator('#info-name')).toHaveText('A 3/5');
    await expect(page.locator('#info-year')).toHaveText('1902');
    await expect(page.locator('#info-next')).toHaveText('Next era: 1919');
    await expect(page.locator('#info-speed')).toHaveText('100 km/h');
    await expect(page.locator('#info-built')).toHaveText('express trains on the main lines');
    // Unknown values are left out, not shown empty (the A 3/5 has no nickname).
    await expect(page.locator('#info-nickname')).toBeHidden();
  });

  test('the card follows the era while it is open', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await infoButton(page).click();
    await page.evaluate(() => {
      const s = document.getElementById('timeline-slider');
      s.value = '2';
      s.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('#info-name')).toHaveText('Re 4/4 II');
    await expect(page.locator('#info-era')).toHaveAttribute('aria-label', 'Era 3 of 5, 1964');
  });

  test('the train waits while its card is open; Next era moves on without closing it', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    const u = () => page.evaluate(() => document.querySelector('#train').components['era-train'].u);
    await infoButton(page).click();
    // Brakes over 0.6 s (longer in slow software rendering): wait until it stands.
    await expect.poll(() => page.evaluate(() => document.querySelector('#train').components['era-train'].pace)).toBe(0);
    const stopped = await u();
    await page.waitForTimeout(400);
    expect(await u()).toBeCloseTo(stopped, 6);
    await page.locator('#info-next').click();
    await expect(page.locator('#info-name')).toHaveText('Ce 6/8 II');
    await expect(card(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(u).not.toBeCloseTo(stopped, 4);
  });

  test('back closes the card and stays in the app; ✕ leaves no extra history entry', async ({ page }) => {
    await page.goto('/?debug');
    await open3d(page);
    await infoButton(page).click();
    await expect(card(page)).toBeVisible();
    await page.goBack();
    await expect(card(page)).toBeHidden();
    expect(page.url()).toContain('/?debug');
    await expect(page.locator('a-scene')).toBeAttached();
    await expect.poll(() => page.evaluate(() => document.querySelector('#train').components['era-train'].pace)).toBe(1);
    // Closed with ✕: its entry goes too, so the next back is a real back.
    await infoButton(page).click();
    await page.locator('#info-close').click();
    await expect(card(page)).toBeHidden();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => history.state)).toBeNull();
  });

  test('Look closer from the card opens inspect; back then closes inspect', async ({ page }) => {
    await page.goto('/?debug');
    await open3d(page);
    await infoButton(page).click();
    await page.locator('#info-look').click();
    await expect(page.locator('#inspect')).toBeVisible();
    await expect(card(page)).toBeHidden();
    await page.goBack();
    await expect(page.locator('#inspect')).toBeHidden();
    expect(page.url()).toContain('/?debug');
  });

  test('✕, the backdrop and Escape close it', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await infoButton(page).click();
    await card(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(card(page)).toBeHidden();
    await expect(infoButton(page)).toBeFocused();
    await infoButton(page).click();
    await page.locator('#info-backdrop').click({ position: { x: 10, y: 10 } });
    await expect(card(page)).toBeHidden();
    await infoButton(page).click();
    await page.keyboard.press('Escape');
    await expect(card(page)).toBeHidden();
  });

  test('on the last era: Ride again and the source link', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await slider(page).fill('4');
    await infoButton(page).click();
    await expect(page.locator('#info-next')).toBeHidden();
    const source = page.locator('#info-source');
    await expect(source).toBeVisible();
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('rel', 'noopener');
    await page.getByRole('button', { name: 'Ride again' }).click();
    await expect(page.locator('#era-year')).toHaveText('1902');
    await expect(page.locator('#info-name')).toHaveText('A 3/5');
  });

  test('Look closer closes the card', async ({ page }) => {
    await page.goto('/');
    await open3d(page);
    await infoButton(page).click();
    await page.getByRole('button', { name: 'Look closer' }).click();
    await expect(card(page)).toBeHidden();
  });
});

test.describe('F5 · sound', () => {
  test('loads after the first tap, plays the station arrival, and the mute button is remembered', async ({ page, browserName }) => {
    // Playwright's WebKit on Windows has no Web Audio (real Safari does): there only the button is checked.
    const audio = browserName !== 'webkit';
    await page.goto('/?debug');
    await expect.poll(() => page.evaluate(() => window.__endless?.sound.ready), LOAD_TIMEOUT).toBe(false); // no audio before a tap
    await open3d(page);
    if (audio) {
      await expect.poll(() => page.evaluate(() => window.__endless.sound.ready), LOAD_TIMEOUT).toBe(true);
      await expect.poll(() => page.evaluate(() => window.__endless.sound.playing)).toContain('station');
    }
    const toggle = page.locator('#sound-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.locator('#sound-toggle')).toHaveAttribute('aria-pressed', 'false');
  });

  test('sound and weather sit top right, easy to tap, clear of the era label (15.12.2026)', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 }); // the smallest phone tested
    await page.goto('/');
    await open3d(page);
    const controls = page.locator('#scene-controls');
    await expect(controls).toBeVisible();
    const sound = await page.locator('#sound-toggle').boundingBox();
    const weather = await page.locator('#weather-toggle').boundingBox();
    expect(sound.width).toBeGreaterThanOrEqual(44);
    expect(weather.height).toBeGreaterThanOrEqual(44);
    expect(sound.x + sound.width).toBeLessThanOrEqual(weather.x); // sound left, weather in the corner
    expect(weather.x + weather.width).toBeLessThanOrEqual(375);
    // The era label in the timeline is no longer covered by any button.
    // (The label's box spans the card; its text is what must stay clear.)
    const textRight = () =>
      page.evaluate(() => {
        const range = document.createRange();
        range.selectNodeContents(document.getElementById('era-count'));
        return range.getBoundingClientRect().right;
      });
    await expect.poll(async () => (await textRight()) <= (await page.locator('#info-open').boundingBox()).x).toBe(true);
    // The menu opens below the button, on screen.
    await page.locator('#weather-toggle').click();
    const menu = await page.locator('#weather-menu').boundingBox();
    expect(menu.y).toBeGreaterThan(weather.y + weather.height);
    expect(menu.x).toBeGreaterThanOrEqual(0);
    // They go with the timeline, e.g. while the info card is open.
    await page.keyboard.press('Escape');
    await page.locator('#info-open').click();
    await expect(controls).toBeHidden();
  });
});

test.describe('Inspect mode', () => {
  const layer = (page) => page.locator('#inspect');

  async function open3dDebug(page) {
    await page.goto('/?debug');
    await open3d(page);
    await expect.poll(() => page.evaluate(() => !!document.querySelector('#train').components['era-train'].currentModel()), LOAD_TIMEOUT).toBe(true);
  }

  /** Screen point of the moving train's centre. */
  const trainPoint = (page) =>
    page.evaluate(() => {
      const scene = document.querySelector('a-scene');
      const train = document.querySelector('#train').components['era-train'];
      const p = train.group.getWorldPosition(new AFRAME.THREE.Vector3()).project(scene.camera);
      const rect = scene.canvas.getBoundingClientRect();
      return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
    });

  // Holds the train still for the tap (slow software rendering otherwise taps where it just was).
  async function tapTrain(page) {
    const train = () => document.querySelector('#train').components['era-train'];
    await page.evaluate(`(${train})().setPaused(true)`);
    await expect.poll(() => page.evaluate(`(${train})().pace`)).toBe(0);
    const { x, y } = await trainPoint(page);
    await page.mouse.click(x, y);
    await page.evaluate(`(${train})().setPaused(false)`);
  }

  const inspectState = (page) =>
    page.evaluate(() => {
      const inspect = window.__endless.inspect;
      const scene = document.querySelector('a-scene');
      let clones = 0;
      scene.camera.traverse((node) => node.userData.inspectClone && (clones += 1));
      return {
        open: inspect.isOpen,
        clones,
        contentVisible: document.querySelector('#content').object3D.visible,
        ...inspect.view,
      };
    });

  test('tapping the train opens it on its own, with year and name', async ({ page }) => {
    await open3dDebug(page);
    await page.locator('#timeline-play').click(); // Play stops when inspect opens
    await tapTrain(page);
    await expect(layer(page)).toBeVisible();
    await expect(page.locator('#inspect-year')).toHaveText('1902');
    await expect(page.locator('#inspect-name')).toHaveText('A 3/5');
    await expect(page.locator('#timeline')).toBeHidden();
    await expect(page.locator('#timeline-play')).toHaveAttribute('aria-pressed', 'false');
    const s = await inspectState(page);
    expect(s).toMatchObject({ open: true, clones: 1, contentVisible: false });
  });

  test('drag turns it, the wheel zooms within limits', async ({ page }) => {
    await open3dDebug(page);
    await tapTrain(page);
    await expect(layer(page)).toBeVisible();
    const before = await inspectState(page);
    await page.mouse.move(200, 300);
    await page.mouse.down();
    await page.mouse.move(320, 300, { steps: 5 });
    await page.mouse.up();
    const turned = await inspectState(page);
    expect(turned.yaw).toBeGreaterThan(before.yaw);
    for (let i = 0; i < 30; i += 1) await page.mouse.wheel(0, -100);
    await expect.poll(async () => (await inspectState(page)).zoom).toBe(2.5);
  });

  test('✕ closes it: the track and the driving train are back', async ({ page }) => {
    await open3dDebug(page);
    await tapTrain(page);
    await page.locator('#inspect-close').click();
    await expect(layer(page)).toBeHidden();
    await expect(page.locator('#timeline')).toBeVisible();
    const s = await inspectState(page);
    expect(s).toMatchObject({ open: false, clones: 0, contentVisible: true });
    const u = () => page.evaluate(() => document.querySelector('#train').components['era-train'].u);
    const u0 = await u();
    await expect.poll(u).not.toBe(u0);
  });

  test('the train flies onto a turntable in front of a backdrop and back onto the track', async ({ page }) => {
    await open3dDebug(page);
    const stage = () =>
      page.evaluate(() => {
        const holder = document.querySelector('a-scene').camera.getObjectByName('inspect');
        const model = document.querySelector('#train').components['era-train'].currentModel();
        return {
          staged: !!holder?.getObjectByName('inspect-podium') && !!holder?.getObjectByName('inspect-backdrop'),
          onTrack: model.visible,
          island: document.querySelector('#content').object3D.visible,
        };
      });
    await tapTrain(page);
    await expect(layer(page)).toBeVisible();
    // Landed: turntable and backdrop up, the island covered, the train on the track replaced by the copy.
    await expect.poll(stage).toEqual({ staged: true, onTrack: false, island: false });
    await page.locator('#inspect-close').click();
    await expect(layer(page)).toBeHidden();
    await expect.poll(stage).toEqual({ staged: false, onTrack: true, island: true });
  });

  test('Escape and the browser back gesture close it', async ({ page }) => {
    await open3dDebug(page);
    await tapTrain(page);
    await page.keyboard.press('Escape');
    await expect(layer(page)).toBeHidden();
    await tapTrain(page);
    await expect(layer(page)).toBeVisible();
    await page.goBack();
    await expect(layer(page)).toBeHidden();
    expect(page.url()).toContain('/?debug');
  });

  test('Look closer on the info card opens it; Info inside opens the card on top', async ({ page }) => {
    await open3dDebug(page);
    await page.locator('#info-open').click();
    await page.getByRole('button', { name: 'Look closer' }).click();
    await expect(layer(page)).toBeVisible();
    await page.locator('#inspect-info').click();
    await expect(page.locator('#info-card')).toBeVisible();
    // Escape closes the card first, then inspect.
    await page.keyboard.press('Escape');
    await expect(page.locator('#info-card')).toBeHidden();
    await expect(layer(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(layer(page)).toBeHidden();
  });

  test('dragging over the train turns the scene and does not open inspect', async ({ page }) => {
    await open3dDebug(page);
    const { x, y } = await trainPoint(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    await expect(layer(page)).toBeHidden();
  });

  test('an era change while open: after closing, exactly one train of the current era', async ({ page }) => {
    await open3dDebug(page);
    await tapTrain(page);
    await expect(layer(page)).toBeVisible();
    await page.evaluate(() => window.__endless.state.setEra(3));
    await page.locator('#inspect-close').click();
    await expect.poll(() => shows(page, 3), LOAD_TIMEOUT).toBe(true);
  });

  test('no train on the track yet: inspect does not open an empty layer', async ({ page }) => {
    await open3dDebug(page);
    const opened = await page.evaluate(() => {
      const train = document.querySelector('#train').components['era-train'];
      const model = train.model;
      train.model = null;
      const result = window.__endless.inspect.open();
      train.model = model;
      return result;
    });
    expect(opened).toBe(false);
    await expect(layer(page)).toBeHidden();
  });

  test('a tap where a hidden train was (ticket lost) does not open inspect', async ({ page }) => {
    await open3dDebug(page);
    const { x, y } = await trainPoint(page);
    // MindAR hides the target's content when the ticket is lost but keeps its last pose.
    await page.evaluate(() => (document.querySelector('#content').object3D.visible = false));
    await page.mouse.click(x, y);
    await page.waitForTimeout(300);
    await expect(layer(page)).toBeHidden();
  });

  test('back with the card open over inspect closes the card first', async ({ page }) => {
    await open3dDebug(page);
    await tapTrain(page);
    await page.locator('#inspect-info').click();
    await expect(page.locator('#info-card')).toBeVisible();
    await page.goBack();
    await expect(page.locator('#info-card')).toBeHidden();
    await expect(layer(page)).toBeVisible();
    await page.goBack();
    await expect(layer(page)).toBeHidden();
    expect(page.url()).toContain('/?debug');
  });

  test('Ride again from the card over inspect shows the 1902 train in inspect', async ({ page }) => {
    await open3dDebug(page);
    await page.getByRole('slider', { name: 'Era' }).fill('4');
    await expect.poll(() => shows(page, 4), LOAD_TIMEOUT).toBe(true);
    await tapTrain(page);
    await expect(page.locator('#inspect-year')).toHaveText('2019');
    await page.locator('#inspect-info').click();
    await page.getByRole('button', { name: 'Ride again' }).click();
    await expect(page.locator('#inspect-year')).toHaveText('1902', LOAD_TIMEOUT);
    const eras = await page.evaluate(() => {
      const found = [];
      document.querySelector('a-scene').camera.traverse((n) => n.userData.inspectClone && found.push(n.userData.era));
      return found;
    });
    expect(eras).toEqual([0]);
  });

  test('rebuilding the scene closes the card and inspect', async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.mediaDevices) return;
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    });
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await expect(startAr(page)).toBeEnabled(LOAD_TIMEOUT);
    await startAr(page).click();
    // The camera error shows; behind it, open both layers, then switch to 3D.
    await page.evaluate(() => {
      window.__endless.inspect.open();
      window.__endless.card.open();
    });
    await page.getByRole('button', { name: 'View in 3D' }).click();
    await expect(page.locator('#hint')).toHaveText('Drag to look around', LOAD_TIMEOUT);
    await expect(layer(page)).toBeHidden();
    await expect(page.locator('#info-card')).toBeHidden();
    const s = await inspectState(page);
    expect(s).toMatchObject({ open: false, clones: 0, contentVisible: true });
  });
});

test('no A-Frame VR button in the corner (third feedback)', async ({ page }) => {
  await page.goto('/');
  await open3d(page);
  await expect(page.locator('a-scene')).toBeAttached();
  await expect(page.locator('.a-enter-vr-button')).toHaveCount(0);
});

test.describe('which ticket AR looks for', () => {
  // Only the printed ticket: the old ?target=test / ?target=random switches are gone.
  for (const query of ['', '?target=test', '?target=random']) {
    test(`${query || 'default'}: the printed ticket`, async ({ page }) => {
      await page.addInitScript(() => {
        if (!navigator.mediaDevices) return;
        navigator.mediaDevices.getUserMedia = () => new Promise(() => {}); // camera prompt never answered
      });
      await page.goto(`/${query}`);
      await skipWithoutCamera(page);
      await startAr(page).click(LOAD_TIMEOUT);
      await expect
        .poll(() => page.evaluate(() => document.querySelector('a-scene')?.getAttribute('mindar-image')?.imageTargetSrc ?? ''), LOAD_TIMEOUT)
        .toMatch(/\/ticket-[\w-]+\.mind$/);
    });
  }
});

test.describe('AR camera (focus; pinch zoom removed 13.12.2026)', () => {
  /** A fake back camera (a canvas stream); `canZoom` decides what it says it can do. */
  async function fakeCamera(page, canZoom) {
    await page.addInitScript((canZoom) => {
      if (!navigator.mediaDevices) return;
      window.__constraints = [];
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
        const ctx = canvas.getContext('2d');
        setInterval(() => ctx.fillRect(0, 0, 1, 1), 100);
        const stream = canvas.captureStream(10);
        const track = stream.getVideoTracks()[0];
        track.getCapabilities = () =>
          canZoom ? { zoom: { min: 1, max: 10, step: 0.1 }, focusMode: ['manual', 'continuous'] } : {};
        track.applyConstraints = async (c) => {
          window.__constraints.push(c);
        };
        return stream;
      };
    }, canZoom);
  }

  test('asks the camera to keep focusing; two fingers no longer zoom', async ({ page }) => {
    await fakeCamera(page, true);
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    await expect.poll(() => page.evaluate(() => window.__endless.zoom?.mode), LOAD_TIMEOUT).toBe('camera');
    expect(await page.evaluate(() => window.__constraints)).toContainEqual({ advanced: [{ focusMode: 'continuous' }] });
    await page.evaluate(() => {
      const canvas = document.querySelector('a-scene').canvas;
      const fire = (type, pointerId, x) =>
        canvas.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: 300, isPrimary: pointerId === 1, bubbles: true }));
      fire('pointerdown', 1, 250);
      fire('pointerdown', 2, 350);
      fire('pointermove', 2, 600);
      fire('pointerup', 2, 600);
      fire('pointerup', 1, 250);
    });
    expect(await page.evaluate(() => window.__constraints.some((c) => c.advanced?.[0]?.zoom > 1))).toBe(false);
    await expect(page.locator('#zoom-reset')).toHaveCount(0);
    // The island stays bigger than the card underneath, so no paper edge shows.
    const cover = await page.evaluate(() => document.querySelector('#ticket-cover').object3D.scale.x);
    expect(cover).toBeCloseTo(1.12);
  });

  test('scan guide: shows what to point at until found, and again when lost', async ({ page }) => {
    await fakeCamera(page, true);
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    const guide = page.locator('#scan-guide');
    await expect(guide).toBeVisible(LOAD_TIMEOUT);
    await expect(guide).toContainText('Point your camera at the ticket');
    await expect(guide.locator('.scan-preview')).toHaveAttribute('src', /ticket-preview.*\.webp/);
    await expect(page.locator('#hint')).toBeHidden();

    const target = '[mindar-image-target]';
    await page.evaluate((t) => document.querySelector(t).emit('targetFound'), target);
    await expect(guide).toBeHidden();
    await page.evaluate((t) => document.querySelector(t).emit('targetLost'), target);
    await expect(guide).toContainText('Ticket lost', { timeout: 3000 });
    await expect(guide).toHaveAttribute('data-state', 'lost');
  });

  test('UX stages: no timeline while scanning; it enters when found, inviting the drag, and leaves when lost', async ({ page }) => {
    await fakeCamera(page, true);
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    const timeline = page.locator('#timeline');
    await expect(page.locator('#scan-guide')).toBeVisible(LOAD_TIMEOUT);
    await expect(timeline).toBeHidden(); // stage 2, Scan: scan frame and hint only

    const target = '[mindar-image-target]';
    await page.evaluate((t) => document.querySelector(t).emit('targetFound'), target);
    await expect(timeline).toBeVisible(); // stage 3, Travel in time
    await expect(page.locator('#era-count')).toHaveText('Drag to travel in time');
    await expect(timeline).toHaveClass(/is-inviting/);
    await expect(page.locator('#hint')).toBeHidden(); // one instruction at a time

    await page.getByRole('slider', { name: 'Era' }).fill('1');
    await expect(page.locator('#era-count')).toHaveText('Era 2 of 5');
    await expect(timeline).not.toHaveClass(/is-inviting/);

    await page.locator('#timeline-play').click();
    await page.evaluate((t) => document.querySelector(t).emit('targetLost'), target);
    await expect(timeline).toBeHidden({ timeout: 3000 }); // back to Scan after 1 s
    await expect(page.locator('#timeline-play')).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate((t) => document.querySelector(t).emit('targetFound'), target);
    await expect(timeline).toBeVisible();
    await expect(page.locator('#era-count')).toHaveText('Era 2 of 5'); // the invitation is shown once
  });

  test('tap to focus: asks the camera to focus where tapped and shows a ring', async ({ page }) => {
    await fakeCamera(page, true);
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    await expect.poll(() => page.evaluate(() => window.__endless.zoom?.mode), LOAD_TIMEOUT).toBe('camera');
    await page.mouse.click(60, 200); // left edge, away from the (hidden) train
    await expect(page.locator('#focus-ring')).toBeVisible();
    const last = await page.evaluate(() => window.__constraints.find((c) => c.advanced?.[0]?.pointsOfInterest));
    expect(last.advanced[0].focusMode).toBe('single-shot');
    expect(last.advanced[0].pointsOfInterest[0].x).toBeGreaterThanOrEqual(0);
    expect(last.advanced[0].pointsOfInterest[0].x).toBeLessThan(0.5);
  });

  test('the tracker needs more matching points on a detailed target', async ({ page }) => {
    await fakeCamera(page, false);
    await page.goto('/?debug');
    await skipWithoutCamera(page);
    await startAr(page).click(LOAD_TIMEOUT);
    await expect.poll(() => page.evaluate(() => window.__endless.zoom?.mode), LOAD_TIMEOUT).toBe('island');
    const guarded = await page.evaluate(
      () => document.querySelector('a-scene').systems['mindar-image-system'].controller.tracker.guarded,
    );
    expect(guarded).toBe(true);
  });
});

test('AR: a camera stopped while in another app restarts when coming back', async ({ page }) => {
  await page.addInitScript(() => {
    if (!navigator.mediaDevices) return;
    window.__cameraStarts = 0;
    navigator.mediaDevices.getUserMedia = async () => {
      window.__cameraStarts += 1;
      const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
      const ctx = canvas.getContext('2d');
      setInterval(() => ctx.fillRect(0, 0, 1, 1), 100);
      return canvas.captureStream(10);
    };
  });
  await page.goto('/?debug');
  await skipWithoutCamera(page);
  await startAr(page).click(LOAD_TIMEOUT);
  await expect.poll(() => page.evaluate(() => window.__endless.zoom?.mode), LOAD_TIMEOUT).toBeTruthy();
  expect(await page.evaluate(() => window.__cameraStarts)).toBe(1);
  // The system stops the camera while the browser is in the background, then the page is shown again.
  await page.evaluate(() => {
    document.querySelector('a-scene').systems['mindar-image-system'].video.srcObject.getVideoTracks()[0].stop();
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => page.evaluate(() => window.__cameraStarts), LOAD_TIMEOUT).toBe(2);
});

test('3D view: the timeline enters once the view is ready and invites the drag', async ({ page }) => {
  await page.goto('/');
  await open3d(page);
  await expect(page.locator('#timeline')).toBeVisible();
  await expect(page.locator('#era-count')).toHaveText('Drag to travel in time');
  await page.locator('#timeline-play').click();
  await expect(page.locator('#era-count')).toHaveText('Era 1 of 5');
});

test('pages declare their dark colours, so browser dark modes (Samsung Internet) leave them alone', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
});

test('landmark pin: follows the era, a tap shows its fact, a tap elsewhere closes it', async ({ page }) => {
  await page.goto('/');
  await open3d(page);
  const pin = page.locator('#landmark-pin .landmark-pin-body');
  const bubble = page.locator('#landmark-bubble');
  await expect(pin).toBeVisible(LOAD_TIMEOUT);
  await expect(pin.locator('.landmark-pin-label')).toHaveText('Water stop'); // plus a "Tap" chip (16.12.2026)
  const box = await pin.boundingBox();
  expect(box.height + 16).toBeGreaterThanOrEqual(44); // label plus its invisible tap margin
  await pin.click();
  await expect(bubble).toBeVisible();
  await expect(bubble).toContainText('water towers');
  await page.mouse.click(5, 300);
  await expect(bubble).toBeHidden();

  await page.locator('#timeline-slider').fill('2');
  await expect(pin.locator('.landmark-pin-label')).toHaveText('The car arrives', LOAD_TIMEOUT);

  // Not over the info card.
  await page.locator('#info-open').click();
  await expect(pin).toBeHidden();
});
