import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const chromePath = process.env.PW_CHROME_PATH; // optional local Chrome when bundled browsers are unavailable

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: false,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
	projects: [
		{
			name: 'chromium',
			use: {
				...devices['Desktop Chrome'],
				...(chromePath ? { launchOptions: { executablePath: chromePath } } : {})
			}
		},
		{ name: 'firefox', use: { ...devices['Desktop Firefox'] } },
		{ name: 'webkit', use: { ...devices['Desktop Safari'] } }
	],
	webServer: {
		command: `node build`,
		port: PORT,
		reuseExistingServer: !process.env.CI,
		env: {
			PORT: String(PORT),
			ORIGIN: `http://localhost:${PORT}`,
			DATABASE_URL: process.env.DATABASE_URL ?? '',
			ADMIN_PASSWORD: 'e2e-password',
			SESSION_SECRET: 'e2e-secret-e2e-secret-e2e-secret-e2e'
		}
	}
});
