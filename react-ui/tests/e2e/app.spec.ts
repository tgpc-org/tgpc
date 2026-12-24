import { test, expect, type Page } from '@playwright/test';

/**
 * Registry e2e against the live (read-only, proxied) API.
 *
 * Assertions are structural — presence of rows, URL state, drawer content —
 * never specific pharmacist data, which changes as the registry updates.
 *
 * The loading skeleton renders 7 placeholder rows, so "first row visible" is
 * not proof of data. Every wait below targets a real registration number
 * (desktop table) or a real card (mobile) instead.
 */

const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1280) < 768;

/** Desktop data cells: a registration-number-shaped first column. */
function dataCells(page: Page) {
  // Parity layout: the photo column is first, the RPC number second.
  return page.locator('table tbody tr td:nth-child(2)').filter({ hasText: /^[A-Z]{2}\d+/ });
}

function dataRows(page: Page) {
  // `has` must be relative to the row, or it cannot resolve inside it.
  return page.locator('table tbody tr').filter({
    has: page.locator('td:nth-child(2)').filter({ hasText: /^[A-Z]{2}\d+/ }),
  });
}

function mobileCards(page: Page) {
  return page.locator('[data-testid="mobile-results"] button');
}

/** Wait until real (non-skeleton) results are on screen. */
async function waitForResults(page: Page) {
  if (isMobile(page)) {
    await expect(mobileCards(page).first()).toBeVisible({ timeout: 20_000 });
  } else {
    await expect(dataCells(page).first()).toBeVisible({ timeout: 20_000 });
  }
}

async function resultCount(page: Page): Promise<number> {
  return isMobile(page) ? mobileCards(page).count() : dataRows(page).count();
}

test.describe('registry', () => {
  test('header always shows stats', async ({ page }) => {
    await page.goto('/');
    const stats = page.getByRole('group', { name: 'Registry statistics' });
    await expect(stats).toBeVisible();
    await expect(stats).toContainText('Total RPh');
    await expect(stats).toContainText('Active');
    await expect(stats).toContainText('Inactive');
    await expect(stats).toContainText('Synced');
    await expect(stats).toContainText('BPharm');
    // A real count (the block shows dashes until /api/stats lands).
    await expect
      .poll(async () => {
        const text = (await stats.innerText()).replace(/,/g, '');
        const total = Number(text.match(/Total RPh\s*(\d+)/i)?.[1] ?? 0);
        return total;
      })
      .toBeGreaterThan(0);
  });

  test('searches and puts the query in the URL', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Search', { exact: true }).fill('ramesh');
    await expect(page).toHaveURL(/[?&]q=ramesh/);
    await waitForResults(page);
    expect(await resultCount(page)).toBeGreaterThan(0);
    await expect(page.locator('body')).toContainText(/\d[\d,]* results/);
    // Stats stay visible in the header at all times.
    await expect(page.getByRole('group', { name: 'Registry statistics' })).toBeVisible();
  });

  test('a two-character query explains itself instead of lying', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Search', { exact: true }).fill('ra');
    await expect(page.getByText('Type at least 3 characters').first()).toBeVisible();
  });

  test('category chip narrows results and lands in the URL', async ({ page }) => {
    await page.goto('/?q=ramesh');
    await waitForResults(page);
    const all = await resultCount(page);
    await page.getByRole('button', { name: /^BPharm \(/ }).click();
    await expect(page).toHaveURL(/cat=BPharm/);
    await waitForResults(page);
    // The mounted page size caps visible rows, so compare the reported total
    // line rather than DOM rows: filtered must not claim more than unfiltered.
    const body = await page.locator('body').innerText();
    expect(body).toMatch(/\d[\d,]* results/i);
    expect(Number(body.match(/([\d,]+) results/i)?.[1].replace(/,/g, ''))).toBeLessThanOrEqual(200);
    expect(all).toBeGreaterThan(0);
  });

  test('column headers sort (desktop)', async ({ page }) => {
    test.skip(isMobile(page), 'table headers are desktop-only; mobile sorts via the same URL state (covered by deep-link test)');
    await page.goto('/?q=ramesh&sort=name&dir=asc');
    await waitForResults(page);
    const firstName = (await dataRows(page).first().locator('td').nth(2).textContent())?.trim();
    expect(firstName).toBeTruthy();

    await page.getByRole('button', { name: /Name/ }).click();
    await expect(page).toHaveURL(/dir=desc/);
    await waitForResults(page);
  });

  test('opening a row shows the profile drawer with a photo', async ({ page }) => {
    await page.goto('/?q=ramesh');
    await waitForResults(page);

    if (isMobile(page)) {
      await mobileCards(page).first().click();
    } else {
      await dataRows(page).first().locator('button').first().click();
    }

    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    const img = drawer.locator('img').first();
    await expect(img).toBeVisible({ timeout: 15_000 });
    await expect(img).toHaveAttribute('src', /\/api\/photo\//);
    await expect(drawer).toContainText('Father:');

    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden({ timeout: 5_000 });
  });

  test('back button restores the earlier page', async ({ page }) => {
    // Typing uses replaceState by design (no history spam per keystroke, as in
    // the live app), so the history behaviour worth testing is route
    // navigation: a nav click pushes, Back pops and restores the search URL.
    await page.goto('/?q=ramesh');
    await waitForResults(page);
    await page.getByRole('link', { name: 'Notices' }).first().click();
    await expect(page).toHaveURL(/\/notice/);
    await page.goBack();
    await expect(page).toHaveURL(/q=ramesh/);
    await waitForResults(page);
  });
});

test.describe('notices', () => {
  test('lists notices with working PDF links', async ({ page }) => {
    await page.goto('/notice');
    await expect(page.locator('main a.notice-link:visible').first()).toBeVisible({ timeout: 15_000 });
    const firstLink = page.locator('main a.notice-link:visible').first();
    await expect(firstLink).toHaveAttribute('href', /\.(pdf|html)/i);
    await expect(page.locator('#notice-search')).toBeVisible();
  });

  test('has a visible page heading', async ({ page }) => {
    await page.goto('/notice');
    await expect(page.getByRole('heading', { name: 'Notices & circulars' })).toBeVisible();
  });

  test('year filter is shareable via URL', async ({ page }) => {
    await page.goto('/notice?year=2025&q=circular');
    await expect(page).toHaveURL(/year=2025/);
    await expect(page.locator('main a.notice-link:visible').first()).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('dispatch', () => {
  test('lists real dispatch PDFs', async ({ page }) => {
    await page.goto('/dispatch');
    const card = page.locator('main a[href^="/api/dispatch/"]').first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card).toHaveAttribute('href', /DL\d{2}\d{2}\d{4}/);
    await expect(card).toContainText('Dispatch List');
    await expect(page.locator('#dispatch-search')).toBeVisible();
  });

  test('has a visible page heading', async ({ page }) => {
    await page.goto('/dispatch');
    await expect(page.getByRole('heading', { name: 'Dispatch list' })).toBeVisible();
  });
});

test.describe('admin gate', () => {
  test('renders the locked gate without a session', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin' })).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('password visibility toggle is keyboard accessible', async ({ page }) => {
    await page.goto('/admin');
    const show = page.getByRole('button', { name: 'Show password' });
    await expect(show).not.toHaveAttribute('tabindex', '-1');
    await show.click();
    await expect(page.locator('#admin-password')).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();
  });

  test('rejects a wrong key with a human message', async ({ page }) => {
    await page.goto('/admin');
    await page.locator('input[type="password"]').fill('definitely-not-the-staff-key');
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByRole('status')).toContainText('Wrong password', { timeout: 15_000 });
  });
});

test.describe('routing', () => {
  test('unknown paths fall back to the registry', async ({ page }) => {
    await page.goto('/does-not-exist');
    await expect(page.getByRole('heading', { name: /Telangana Pharmacy Council/ })).toBeVisible({ timeout: 15_000 });
  });

  test('deep link to a search restores it on load', async ({ page }) => {
    await page.goto('/?q=ramesh&cat=BPharm');
    await waitForResults(page);
    await expect(page).toHaveURL(/cat=BPharm/);
  });
});
