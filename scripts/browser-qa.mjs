#!/usr/bin/env node

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';

import { createStaticServer } from '../serve.mjs';

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const distRoot = path.join(projectRoot, 'dist');
const artifactsDir = path.join(projectRoot, 'qa-artifacts');
const qaTimeoutMs = Number(process.env.APEX_QA_TIMEOUT_MS ?? 900_000);
const browserOperationsTimeoutMs = 240_000;

const elements = [
  'menu',
  'start',
  'watch',
  'resume',
  'credits',
  'bar',
  'audio',
  'pause',
  'leave',
  'actions',
  'left',
  'right',
  'brake',
  'boost',
];

function stage(label) {
  console.error(`[qa] ${label}`);
}

function withLowQuality(origin) {
  const url = new URL(origin);
  url.searchParams.set('low', '1');
  return url.href;
}

async function startLocalServer() {
  if (!existsSync(path.join(distRoot, 'index.html'))) {
    throw new Error('dist/index.html is missing; run npm run build first');
  }

  const server = createStaticServer({
    root: distRoot,
    base: '/apex-riviera/',
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address === 'object', 'local server has no port');
  return {
    server,
    origin: `http://127.0.0.1:${address.port}/apex-riviera/`,
  };
}

function attachDiagnostics(page, expectedOrigin) {
  const diagnostics = {
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
    badResponses: [],
    foreignRequests: [],
  };

  page.on('console', (message) => {
    if (message.type() === 'error') {
      diagnostics.consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    diagnostics.pageErrors.push(error.message);
  });
  page.on('requestfailed', (request) => {
    diagnostics.requestFailures.push(
      `${request.url()} ${request.failure()?.errorText ?? 'unknown failure'}`,
    );
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      diagnostics.badResponses.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.protocol !== 'data:' &&
      url.protocol !== 'blob:' &&
      url.origin !== expectedOrigin
    ) {
      diagnostics.foreignRequests.push(request.url());
    }
  });

  return diagnostics;
}

async function waitForLoaded(page, origin) {
  await page.goto(withLowQuality(origin), {
    waitUntil: 'domcontentloaded',
    timeout: browserOperationsTimeoutMs,
  });
  await page.waitForFunction(
    () => {
      if (window.failure) {
        throw new Error(`application reported: ${window.failure}`);
      }
      return (
        document.body.classList.contains('loaded') &&
        typeof window.runState === 'function'
      );
    },
    undefined,
    { timeout: browserOperationsTimeoutMs, polling: 250 },
  );
  await page.waitForTimeout(250);
}

async function readState(page) {
  return page.evaluate((elementIds) => {
    const rect = (element) => {
      const value = element.getBoundingClientRect();
      return {
        x: value.x,
        y: value.y,
        width: value.width,
        height: value.height,
        right: value.right,
        bottom: value.bottom,
      };
    };
    const elementState = (id) => {
      const element = document.getElementById(id);
      const style = getComputedStyle(element);
      const bounds = rect(element);
      return {
        hidden: element.hidden,
        text: element.textContent.trim(),
        visible:
          !element.hidden &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          bounds.width > 0 &&
          bounds.height > 0,
        rect: bounds,
      };
    };

    const canvas = document.getElementById('screen');
    const gl = canvas.getContext('webgl2');
    return {
      title: document.title,
      failure: window.failure ?? null,
      loaded: document.body.classList.contains('loaded'),
      webgl2: gl instanceof WebGL2RenderingContext,
      webglContextLost: gl ? gl.isContextLost() : true,
      drawingBuffer: gl
        ? {
            width: gl.drawingBufferWidth,
            height: gl.drawingBufferHeight,
          }
        : null,
      viewport: { width: innerWidth, height: innerHeight },
      pointerCoarse: matchMedia('(pointer:coarse)').matches,
      overflow: {
        width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight,
      },
      touchGuideVisible:
        getComputedStyle(document.querySelector('.touch-guide')).display !==
        'none',
      keyboardVisible:
        getComputedStyle(document.querySelector('.keyboard')).display !==
        'none',
      run: window.runState(),
      elements: Object.fromEntries(
        elementIds.map((id) => [id, elementState(id)]),
      ),
    };
  }, elements);
}

function assertCommon(state, viewport) {
  assert.equal(state.title, 'APEX / RIVIERA');
  assert.equal(state.failure, null);
  assert.equal(state.loaded, true);
  assert.equal(state.webgl2, true, 'WebGL 2 is unavailable');
  assert.equal(state.webglContextLost, false, 'WebGL context was lost');
  assert.ok(
    state.drawingBuffer?.width >= 300 &&
      state.drawingBuffer?.height >= 300,
    `unexpected WebGL buffer ${JSON.stringify(state.drawingBuffer)}`,
  );
  assert.deepEqual(state.viewport, viewport);
  assert.deepEqual(state.overflow, viewport, 'document overflows the viewport');
  assert.equal(Number.isFinite(state.run.time), true);
  assert.equal(Number.isFinite(state.run.s), true);
  assert.equal(Number.isFinite(state.run.speed), true);
  assert.ok(state.run.scale >= 0.6 && state.run.scale <= 1);
}

function assertVisible(state, ids, expected) {
  for (const id of ids) {
    assert.equal(
      state.elements[id]?.visible,
      expected,
      `#${id} should ${expected ? '' : 'not '}be visible`,
    );
  }
}

function assertLayout(state, ids) {
  const viewport = state.viewport;
  const visible = ids
    .map((id) => ({ id, ...state.elements[id] }))
    .filter((item) => item.visible);

  for (const item of visible) {
    assert.ok(item.rect.x >= -0.5, `#${item.id} starts past left edge`);
    assert.ok(item.rect.y >= -0.5, `#${item.id} starts past top edge`);
    assert.ok(
      item.rect.right <= viewport.width + 0.5,
      `#${item.id} ends past right edge`,
    );
    assert.ok(
      item.rect.bottom <= viewport.height + 0.5,
      `#${item.id} ends past bottom edge`,
    );
  }

  const buttons = visible.filter((item) =>
    [
      'start',
      'watch',
      'resume',
      'audio',
      'pause',
      'leave',
      'left',
      'right',
      'brake',
      'boost',
    ].includes(item.id),
  );
  for (let left = 0; left < buttons.length; left += 1) {
    for (let right = left + 1; right < buttons.length; right += 1) {
      const a = buttons[left];
      const b = buttons[right];
      const overlap =
        a.rect.x < b.rect.right &&
        a.rect.right > b.rect.x &&
        a.rect.y < b.rect.bottom &&
        a.rect.bottom > b.rect.y;
      assert.equal(overlap, false, `#${a.id} overlaps #${b.id}`);
    }
  }
}

async function waitForAdvance(page, minimumDelta, expectedDemo) {
  const before = await page.evaluate(() => window.runState());
  await page.waitForFunction(
    ({ minimumDelta: delta, previousS, previousTime, demo }) => {
      const state = window.runState();
      return (
        state.mode === 'run' &&
        state.paused === false &&
        state.demo === demo &&
        state.time >= previousTime + delta &&
        state.s !== previousS
      );
    },
    {
      minimumDelta,
      previousS: before.s,
      previousTime: before.time,
      demo: expectedDemo,
    },
    { timeout: browserOperationsTimeoutMs, polling: 250 },
  );
  return page.evaluate(() => window.runState());
}

async function saveScreenshot(page, name) {
  const filePath = path.join(artifactsDir, name);
  const buffer = await page.screenshot({
    path: filePath,
    fullPage: false,
    timeout: browserOperationsTimeoutMs,
  });
  assert.ok(buffer.byteLength > 20_000, `${name} is unexpectedly small`);
  return {
    name,
    bytes: buffer.byteLength,
    sha256: createHash('sha256').update(buffer).digest('hex'),
  };
}

function assertDiagnostics(diagnostics, label) {
  assert.deepEqual(diagnostics.consoleErrors, [], `${label} console errors`);
  assert.deepEqual(diagnostics.pageErrors, [], `${label} page errors`);
  assert.deepEqual(
    diagnostics.requestFailures,
    [],
    `${label} request failures`,
  );
  assert.deepEqual(diagnostics.badResponses, [], `${label} bad responses`);
  assert.deepEqual(
    diagnostics.foreignRequests,
    [],
    `${label} foreign requests`,
  );
}

async function toggleAudio(page) {
  assert.equal(await page.locator('#audio').textContent(), 'Sound on');
  await page.locator('#audio').click();
  assert.equal(await page.locator('#audio').textContent(), 'Sound off');
  await page.locator('#audio').click();
  assert.equal(await page.locator('#audio').textContent(), 'Sound on');
}

async function closeBrowserWithTimeout(activeBrowser) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(false), 15_000);
  });
  try {
    return await Promise.race([
      activeBrowser.close().then(
        () => true,
        () => true,
      ),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function verifyDesktop(browser, origin) {
  stage('desktop: creating 1280x720 context');
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(browserOperationsTimeoutMs);
  const diagnostics = attachDiagnostics(page, new URL(origin).origin);

  stage('desktop: loading WebGL menu');
  await waitForLoaded(page, origin);
  const initial = await readState(page);
  assertCommon(initial, { width: 1280, height: 720 });
  assert.equal(initial.pointerCoarse, false);
  assert.equal(initial.run.mode, 'menu');
  assertVisible(initial, ['menu', 'start', 'watch', 'credits'], true);
  assertVisible(initial, ['resume', 'bar', 'actions'], false);
  assertLayout(initial, ['start', 'watch', 'credits']);
  const menuScreenshot = await saveScreenshot(page, 'apex-desktop-menu.png');

  stage('desktop: entering Watch run and checking simulation advance');
  await page.locator('#watch').click();
  await page.waitForFunction(
    () => {
      const state = window.runState();
      return state.mode === 'run' && state.demo === true && !state.paused;
    },
    undefined,
    { timeout: browserOperationsTimeoutMs, polling: 250 },
  );
  const started = await waitForAdvance(page, 0.25, true);
  assert.equal(started.time > 0.25, true);
  assert.equal(await page.locator('#bar').isVisible(), true);
  assert.equal(await page.locator('#actions').isVisible(), false);
  const running = await readState(page);
  assertVisible(running, ['bar', 'audio', 'pause', 'leave'], true);
  assertVisible(running, ['menu', 'actions'], false);
  assertLayout(running, ['audio', 'pause', 'leave']);
  const raceScreenshot = await saveScreenshot(page, 'apex-desktop-race.png');

  stage('desktop: checking pause, resume and audio toggle');
  await page.locator('#pause').click();
  await page.waitForFunction(
    () => window.runState().paused === true,
    undefined,
    { timeout: 30_000 },
  );
  const pausedBefore = await page.evaluate(() => window.runState());
  await page.waitForTimeout(500);
  const pausedAfter = await page.evaluate(() => window.runState());
  assert.equal(
    pausedAfter.time,
    pausedBefore.time,
    'simulation advanced while paused',
  );
  assert.equal(await page.locator('#resume').isVisible(), true);
  await page.locator('#resume').click();
  await page.waitForFunction(
    () => window.runState().paused === false,
    undefined,
    { timeout: 30_000 },
  );
  await waitForAdvance(page, 0.1, true);
  await toggleAudio(page);

  stage('desktop: registering Race mode reset');
  await page.locator('#leave').click();
  await page.waitForFunction(
    () => {
      const state = window.runState();
      return state.mode === 'run' && state.demo === false && !state.paused;
    },
    undefined,
    { timeout: 30_000, polling: 250 },
  );
  assert.equal(await page.locator('#leave').textContent(), 'Restart');

  assertDiagnostics(diagnostics, 'desktop');
  await context.close();
  stage('desktop: passed');
  return {
    viewport: initial.viewport,
    initialMode: initial.run.mode,
    watchRunTime: started.time,
    watchRunPosition: started.s,
    pauseResume: true,
    audioToggle: true,
    screenshots: [menuScreenshot, raceScreenshot],
  };
}

async function verifyMobile(browser, origin) {
  stage('mobile: creating 390x844 touch context');
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(browserOperationsTimeoutMs);
  const diagnostics = attachDiagnostics(page, new URL(origin).origin);

  stage('mobile: loading WebGL menu');
  await waitForLoaded(page, origin);
  const initial = await readState(page);
  assertCommon(initial, { width: 390, height: 844 });
  assert.equal(initial.pointerCoarse, true);
  assert.equal(initial.run.mode, 'menu');
  assert.equal(initial.touchGuideVisible, true);
  assert.equal(initial.keyboardVisible, false);
  assertVisible(initial, ['menu', 'start', 'watch', 'credits'], true);
  assertVisible(initial, ['resume', 'bar', 'actions'], false);
  assertLayout(initial, ['start', 'watch', 'credits']);
  const menuScreenshot = await saveScreenshot(page, 'apex-mobile-menu.png');

  stage('mobile: starting Race and checking touch layout');
  await page.locator('#start').tap();
  await page.waitForFunction(
    () => {
      const state = window.runState();
      return state.mode === 'run' && state.demo === false && !state.paused;
    },
    undefined,
    { timeout: browserOperationsTimeoutMs, polling: 250 },
  );
  const started = await waitForAdvance(page, 0.2, false);
  const running = await readState(page);
  assertVisible(
    running,
    [
      'bar',
      'audio',
      'pause',
      'leave',
      'actions',
      'left',
      'right',
      'brake',
      'boost',
    ],
    true,
  );
  assertVisible(running, ['menu'], false);
  assertLayout(running, [
    'audio',
    'pause',
    'leave',
    'left',
    'right',
    'brake',
    'boost',
  ]);

  stage('mobile: holding steer-right pointer control');
  const beforeSteer = await page.evaluate(() => window.runState());
  const right = page.locator('#right');
  const box = await right.boundingBox();
  assert.ok(box, 'steer-right button has no bounding box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  try {
    await page.waitForFunction(
      (initialU) => window.runState().u > initialU + 0.01,
      beforeSteer.u,
      { timeout: 120_000, polling: 250 },
    );
    assert.equal(
      await right.evaluate((element) => element.classList.contains('active')),
      true,
      'steer-right control did not enter its active state',
    );
  } finally {
    await page.mouse.up();
  }
  const afterSteer = await page.evaluate(() => window.runState());
  const raceScreenshot = await saveScreenshot(page, 'apex-mobile-race.png');

  stage('mobile: checking audio toggle and pause');
  await toggleAudio(page);
  await page.locator('#pause').tap();
  await page.waitForFunction(
    () => window.runState().paused === true,
    undefined,
    { timeout: 30_000 },
  );
  assertVisible(await readState(page), ['menu', 'resume', 'start'], true);

  assertDiagnostics(diagnostics, 'mobile');
  await context.close();
  stage('mobile: passed');
  return {
    viewport: initial.viewport,
    coarsePointer: initial.pointerCoarse,
    raceStartTime: started.time,
    raceStartPosition: started.s,
    steeringBefore: beforeSteer.u,
    steeringAfter: afterSteer.u,
    audioToggle: true,
    pause: true,
    screenshots: [menuScreenshot, raceScreenshot],
  };
}

let server;
let browser;
let watchdog;
const exitCode = { value: 0 };

try {
  stage('starting');
  await mkdir(artifactsDir, { recursive: true });

  let origin = process.env.APEX_QA_URL;
  if (!origin) {
    const local = await startLocalServer();
    server = local.server;
    origin = local.origin;
  } else {
    origin = new URL(origin).href;
  }

  const timeout = setTimeout(() => {
    console.error(`QA exceeded the ${qaTimeoutMs}ms overall time limit`);
    process.exit(1);
  }, qaTimeoutMs);
  timeout.unref();
  watchdog = timeout;

  const executablePath =
    process.env.CHROME_PATH ??
    (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  stage('launching Chromium with software WebGL 2');
  browser = await chromium.launch({
    headless: true,
    executablePath,
    channel: executablePath ? undefined : 'chrome',
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--disable-dev-shm-usage',
      '--no-sandbox',
    ],
  });

  const desktop = await verifyDesktop(browser, origin);
  const mobile = await verifyMobile(browser, origin);
  console.log(
    JSON.stringify(
      {
        status: 'passed',
        testedAt: new Date().toISOString(),
        url: withLowQuality(origin),
        desktop,
        mobile,
      },
      null,
      2,
    ),
  );
} catch (error) {
  exitCode.value = 1;
  console.error(error instanceof Error ? error.stack : error);
} finally {
  if (watchdog) {
    clearTimeout(watchdog);
  }
  if (browser) {
    const closed = await closeBrowserWithTimeout(browser);
    if (!closed) {
      console.error('[qa] browser shutdown timed out; forcing process exit');
      process.exit(exitCode.value);
    }
  }
  if (server) {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections?.();
    });
  }
  process.exitCode = exitCode.value;
}
