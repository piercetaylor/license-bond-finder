import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './a11y';

// Data comes from `npm run seed:dev -w @lbf/extract`.

test('search to detail page', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('State', { exact: true }).selectOption('MO');
	await page.getByLabel('What does your business do?').fill('used car');
	await page.getByRole('button', { name: 'Search' }).click();

	const results = page.getByRole('region', { name: /bonds? in Missouri/ });
	await expect(results.getByRole('heading', { level: 2 })).toHaveText(
		'1 bond in Missouri matching “used car”'
	);
	await results.getByRole('link', { name: 'Motor vehicle dealer bond' }).click();

	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Motor vehicle dealer bond');
	await expect(page.getByText('$50,000')).toBeVisible();
	await expect(page.locator('blockquote')).toContainText('penal sum of fifty thousand dollars');
	await expect(page.getByRole('link', { name: /RSMo 301\.560/ })).toHaveAttribute(
		'href',
		/revisor\.mo\.gov/
	);
});

test('map links covered states only', async ({ page }) => {
	await page.goto('/');
	const map = page.getByRole('navigation', { name: 'Bonds by state' });
	await expect(map.getByRole('link')).toHaveCount(1);
	await expect(map.locator('svg path')).toHaveCount(51);
	await expect(map.locator('svg a path')).toHaveCount(1);
	await map.getByRole('link', { name: 'Missouri' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Missouri license and permit bonds'
	);
});

test('federal bonds show in state results', async ({ page }) => {
	await page.goto('/?state=MO&q=freight');
	await expect(page.getByRole('link', { name: 'Freight broker bond (BMC-84)' })).toBeVisible();
	await expect(page.getByText('Federal, applies in every state')).toBeVisible();
});

test('unknown bond returns 404', async ({ page }) => {
	const res = await page.goto('/mo/not-a-bond');
	expect(res?.status()).toBe(404);
});

test('keyboard only: search and open a result', async ({ page }) => {
	await page.goto('/');
	await page.keyboard.press('Tab'); // skip link
	await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
	await page.keyboard.press('Tab'); // brand
	await page.keyboard.press('Tab'); // Missouri in the covered-states list under the map
	await expect(page.getByRole('link', { name: 'Missouri' })).toBeFocused();
	await page.keyboard.press('Tab'); // state select
	await expect(page.getByLabel('State', { exact: true })).toBeFocused();
	await page.keyboard.press('Tab');
	await expect(page.getByLabel('What does your business do?')).toBeFocused();
	await page.keyboard.type('notary');
	await page.keyboard.press('Enter');
	const link = page.getByRole('link', { name: 'Notary public bond' });
	await expect(link).toBeVisible();
	await link.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notary public bond');
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('search form still works', async ({ page }) => {
		await page.goto('/');
		await page.getByLabel('What does your business do?').fill('debt');
		await page.getByRole('button', { name: 'Search' }).click();
		await expect(page).toHaveURL(/\?state=MO&q=debt/);
		await expect(page.getByRole('link', { name: 'Debt adjuster bond' })).toBeVisible();
	});
});

for (const path of ['/', '/?state=MO&q=dealer', '/mo', '/mo/notary-public-bond', '/admin/login']) {
	test(`axe: ${path}`, async ({ page }) => {
		await page.goto(path);
		await expectNoAxeViolations(page);
	});
}

test('API returns approved records with CORS and cache headers', async ({ request }) => {
	const res = await request.get('/api/bonds?state=mo&q=notary');
	expect(res.status()).toBe(200);
	expect(res.headers()['access-control-allow-origin']).toBe('*');
	expect(res.headers()['cache-control']).toContain('max-age=300');
	const body = await res.json();
	expect(body).toMatchObject({ state: 'MO', count: 1 });
	expect(body.bonds[0].sourceUrl).toMatch(/^https:\/\/revisor\.mo\.gov\//);

	expect((await request.get('/api/bonds?state=XX')).status()).toBe(400);
});
