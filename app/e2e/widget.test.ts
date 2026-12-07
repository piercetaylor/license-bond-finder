import { expect, test } from '@playwright/test';
import { expectNoAxeViolations } from './a11y';

test('embedded widget searches the API', async ({ page }) => {
	await page.goto('/embed-demo');
	// Locators pierce the widget's open shadow root.
	const box = page.getByLabel('Find license bonds (MO)');
	await box.fill('notary');
	await box.press('Enter');
	await expect(page.getByText('1 bond matching “notary”')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Notary public bond' })).toHaveAttribute(
		'href',
		/\/mo\/notary-public-bond$/
	);
	await expectNoAxeViolations(page);
});
