import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { routeRokuToMock, routeTvOk } from './helpers';

// Marketing screenshot capture (not a regression test): skipped unless SHOTS_OUT is set.
//   SHOTS_OUT=<dir> npx playwright test tests/screenshots.spec.ts
// Uses two fictional Rokus ("Living Room", "Bedroom") backed by the mock Roku.
const out = process.env.SHOTS_OUT;
test.skip(!out, 'set SHOTS_OUT to capture screenshots');

const rokus = [
  { id: 'living-room', name: 'Living Room', ip: '192.168.1.20', model: 'Roku Ultra' },
  { id: 'bedroom', name: 'Bedroom', ip: '192.168.1.21', model: 'Roku Streaming Stick' },
].map(r => ({
  id: r.id,
  name: r.name,
  ip: r.ip,
  ecpEnabled: true,
  deviceInfo: { name: r.name, model: r.model, supportsPrivateListening: true, ecpEnabled: true },
  tv: { type: 'none', ip: null },
}));

test.beforeEach(async ({ page }) => {
  await routeRokuToMock(page);
  await routeTvOk(page);
  await page.route(/\/api\/status/, route => route.fulfill({
    status: 200,
    headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
    body: JSON.stringify({ state: 'idle' }),
  }));
  await page.addInitScript(r => {
    localStorage.setItem('rokus', JSON.stringify(r));
    localStorage.setItem('active-roku-id', 'living-room');
  }, rokus);
  if (out) fs.mkdirSync(out, { recursive: true });
});

const shot = (page: any, name: string) => page.screenshot({ path: path.join(out!, name) });
const settle = (page: any) => page.waitForTimeout(800);

test.describe('phone', () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

  test('remote', async ({ page }) => {
    await page.goto('/remote');
    await expect(page.locator('.dpad-btn.ok')).toBeVisible();
    await settle(page);
    await shot(page, 'remote.png');
  });

  test('apps', async ({ page }) => {
    await page.goto('/apps');
    await expect(page.locator('.tile').first()).toBeVisible();
    await settle(page);
    await shot(page, 'apps.png');
  });

  test('setup', async ({ page }) => {
    await page.goto('/setup');
    await expect(page.locator('[data-testid^="roku-card-"]')).toHaveCount(2);
    await settle(page);
    await shot(page, 'setup.png');
  });

  test('audio', async ({ page }) => {
    await page.goto('/audio');
    await expect(page.locator('.listen-btn')).toBeVisible();
    await settle(page);
    await shot(page, 'audio.png');
  });

  test('switcher', async ({ page }) => {
    await page.goto('/apps');
    await expect(page.locator('.tile').first()).toBeVisible();
    await page.click('app-roku-switcher .current');
    await expect(page.locator('app-roku-switcher .menu li button')).toHaveCount(3);
    await settle(page);
    await shot(page, 'switcher.png');
  });
});

test.describe('desktop', () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  test('remote desktop', async ({ page }) => {
    await page.goto('/remote');
    await expect(page.locator('.dpad-btn.ok')).toBeVisible();
    await settle(page);
    await shot(page, 'remote-desktop.png');
  });
});
