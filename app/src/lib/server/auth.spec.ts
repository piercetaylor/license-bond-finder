import { describe, expect, it } from 'vitest';
import { createLimiter, createSession, passwordMatches, readSession } from './auth';

const secret = 'x'.repeat(32);

describe('sessions', () => {
	it('round-trips a valid session', () => {
		expect(readSession(createSession('admin', secret), secret)).toBe('admin');
	});

	it('rejects a tampered user name', () => {
		const s = createSession('admin', secret).replace(/^admin/, 'root');
		expect(readSession(s, secret)).toBeNull();
	});

	it('rejects a different secret', () => {
		expect(readSession(createSession('admin', secret), 'y'.repeat(32))).toBeNull();
	});

	it('rejects an expired session', () => {
		const s = createSession('admin', secret, 0);
		expect(readSession(s, secret)).toBeNull();
	});

	it('rejects junk', () => {
		expect(readSession('nope', secret)).toBeNull();
		expect(readSession(undefined, secret)).toBeNull();
	});
});

describe('passwordMatches', () => {
	it('compares exactly', () => {
		expect(passwordMatches('correct horse', 'correct horse')).toBe(true);
		expect(passwordMatches('correct horse ', 'correct horse')).toBe(false);
	});
});

describe('createLimiter', () => {
	it('blocks after max failures until the window resets', () => {
		const limiter = createLimiter(2, 1000);
		expect(limiter.blocked('ip', 0)).toBe(false);
		limiter.fail('ip', 0);
		expect(limiter.blocked('ip', 1)).toBe(false);
		limiter.fail('ip', 1);
		expect(limiter.blocked('ip', 2)).toBe(true);
		expect(limiter.blocked('other', 2)).toBe(false);
		expect(limiter.blocked('ip', 1001)).toBe(false);
	});
});
