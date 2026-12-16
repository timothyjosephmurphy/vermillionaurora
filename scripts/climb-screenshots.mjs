// Phone screenshots of the climbing crew. Not part of the test suite.
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { SAMPLE, startClimbPreview } from './climb-preview.mjs';

const dir = process.env.CLIMB_SHOTS || '/opt/cursor/artifacts';
await mkdir(dir, { recursive: true });
const preview = await startClimbPreview({ port: 8791, seed: true });
const browser = await chromium.launch();
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

async function shot(name, { device, name: person, path, prepare }) {
  const context = await browser.newContext(phone);
  if (device) {
    await context.addInitScript(({ storedName, storedDevice }) => {
      localStorage.setItem('tjm-climb-name', storedName);
      localStorage.setItem('tjm-climb-device', storedDevice);
    }, { storedName: person, storedDevice: device });
  }
  const page = await context.newPage();
  await page.goto(preview.url + path, { waitUntil: 'networkidle' });
  await page.locator('#climb-title').waitFor();
  await page.waitForFunction(() => !document.body.textContent.includes('Loading the crew'));
  if (prepare) await prepare(page);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
  await context.close();
}

await shot('climb-upcoming', {
  device: SAMPLE.jordan, name: 'Jordan', path: '/climb/',
});
await shot('climb-plan', {
  device: 'e'.repeat(32), name: 'Riley', path: `/climb/p/${preview.sample.planId}`,
  prepare: async page => {
    await page.getByRole('button', { name: 'Share' }).first().click();
    await page.getByRole('link', { name: 'WhatsApp' }).waitFor();
  },
});
await shot('climb-log', {
  device: SAMPLE.travis, name: 'Travis', path: '/climb/',
  prepare: async page => {
    await page.getByRole('tab', { name: 'Log a climb' }).click();
    await page.locator('#log-place').fill('Stone Gardens');
    await page.locator('#log-grade').selectOption('V4');
  },
});
await shot('climb-progress', {
  device: SAMPLE.travis, name: 'Travis', path: '/climb/',
  prepare: async page => {
    await page.getByRole('tab', { name: 'My climbing' }).click();
    await page.getByRole('heading', { name: 'Crew this month' }).waitFor();
  },
});

await browser.close();
await preview.close();
console.log(dir);
