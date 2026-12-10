// /radar: legacy-key era telemetry is LIVE, the page opens from /api/radar in seconds, and a recount in the browser agrees with the API
// (v3 and v4 kept apart).
import { test, expect } from './fixtures';
const BASE = process.env.E2E_URL || 'https://pocket-drop.vercel.app';

test('radar shows the legacy-key eras within seconds, counted by the API', async ({ page }) => {
  await page.goto(`${BASE}/radar`);
  await expect(page.getByTestId('key-eras-line')).toContainText(/production Pockets were deployed before the v2 key release/, { timeout: 30_000 });
  await expect(page.getByTestId('radar-source')).toContainText(/Counted from Diana contract logs by the API/, { timeout: 30_000 });
  await expect(page.getByTestId('verify-browser')).toBeVisible();
});

test('radar: recounting in the browser agrees with /api/radar and /api/stats', async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto(`${BASE}/radar`);
  await page.getByTestId('verify-browser').click({ timeout: 30_000 });
  await expect(page.getByTestId('api-agrees')).toContainText(/agree|differs/, { timeout: 850_000 });
  await expect(page.getByTestId('api-agrees')).toContainText('agree');
});
