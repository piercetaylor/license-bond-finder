import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './a11y';

test('admin requires sign-in and shows the queue', async ({ page }) => {
	await page.goto('/admin/review');
	await expect(page).toHaveURL(/\/admin\/login/);

	await page.getByLabel('Password').fill('wrong');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toHaveText('Wrong password.');

	await page.getByLabel('Password').fill('e2e-password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/admin\/review$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review queue');
	await expectNoAxeViolations(page);
});
