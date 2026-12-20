import { expect, test } from '@playwright/test';

test('renders the hero and a non-empty live canvas without runtime errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveTitle(/Dynamics Playground/);
  await expect(page.getByRole('heading', { name: /Order is only/ })).toBeVisible();
  const canvas = page.getByRole('img', { name: /Animated two-color particle gas/ });
  await expect(canvas).toBeVisible();
  await page.waitForTimeout(500);
  const pixels = await canvas.evaluate((element: HTMLCanvasElement) => {
    const context = element.getContext('2d');
    if (!context || element.width === 0 || element.height === 0) return { width: 0, height: 0, colored: 0 };
    const data = context.getImageData(0, 0, element.width, element.height).data;
    let colored = 0;
    for (let index = 3; index < data.length; index += 400) {
      if (data[index] > 0) colored += 1;
    }
    return { width: element.width, height: element.height, colored };
  });
  expect(pixels.width).toBeGreaterThan(0);
  expect(pixels.height).toBeGreaterThan(0);
  expect(pixels.colored).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('switches all five experiments and updates their specific controls', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const billiards = page.getByRole('tab', { name: /Billiards/ });
  await billiards.click();
  await expect(billiards).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('img', { name: /stadium billiard table/ })).toBeVisible();
  await page.getByRole('button', { name: 'Circle', exact: true }).click();
  await expect(page.getByRole('img', { name: /circle billiard table/ })).toBeVisible();

  await page.getByRole('tab', { name: /Double pendulum/ }).click();
  await expect(page.getByRole('img', { name: /Two double pendulums/ })).toBeVisible();
  await expect(page.getByText('Δθ₀ = 0.001 rad')).toBeVisible();

  await page.getByRole('tab', { name: /Logistic map/ }).click();
  await expect(page.getByRole('img', { name: /Logistic map time series/ })).toBeVisible();
  await expect(page.getByText('Growth rate r')).toBeVisible();

  await page.getByRole('tab', { name: /Lorenz attractor/ }).click();
  await expect(page.getByRole('img', { name: /Rotating three-dimensional Lorenz attractor/ })).toBeVisible();
  const rayleighSlider = page.getByLabel(/Rayleigh number/);
  await rayleighSlider.press('End');
  await expect(page.locator('output[for="rayleigh-number"]')).toHaveText('40.0');
  await expect(page.getByText('UNSTEADY—OFTEN CHAOTIC', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Pause simulation' }).click();
  await expect(page.getByText('PAUSED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Play simulation' }).click();
  await expect(page.getByText('LIVE', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('opens the gas divider and changes the particle count from the keyboard', async ({ page }) => {
  await page.goto('/');
  const divider = page.getByRole('button', { name: /Closed — colors separated/ });
  await divider.click();
  await expect(page.getByRole('button', { name: /Open — colors can mix/ })).toHaveAttribute('aria-pressed', 'true');
  const particleSlider = page.getByLabel(/Number of particles/);
  await particleSlider.press('End');
  await expect(page.locator('output[for="particle-count"]')).toHaveText('140');
  await page.getByRole('button', { name: 'New initial conditions' }).click();
  await page.getByRole('button', { name: 'Reset simulation' }).click();
  await expect(page.getByText('LIVE', { exact: true })).toBeVisible();
});

test('keeps the mobile layout inside the viewport and preserves the controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
  await page.getByRole('tab', { name: /Particle gas/ }).scrollIntoViewIfNeeded();
  await page.getByRole('tab', { name: /Double pendulum/ }).click();
  await expect(page.getByRole('img', { name: /Two double pendulums/ })).toBeVisible();
  await page.getByRole('tab', { name: /Lorenz attractor/ }).click();
  await expect(page.getByRole('img', { name: /Rotating three-dimensional Lorenz attractor/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause simulation' })).toBeVisible();
  const lorenzDimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(lorenzDimensions.content).toBeLessThanOrEqual(lorenzDimensions.viewport);
});
