import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'docs/hero.png' });
await page.getByRole('button', { name: /Closed — colors separated/ }).click();
await page.waitForTimeout(2200);
await page.locator('#laboratory').screenshot({ path: 'docs/screenshot.png' });
await browser.close();
