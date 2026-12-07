import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'lbf_admin';
export const SESSION_SECONDS = 8 * 60 * 60;

const digest = (s: string) => createHash('sha256').update(s).digest();

/** Constant-time password check. */
export function passwordMatches(given: string, expected: string): boolean {
	return timingSafeEqual(digest(given), digest(expected));
}

function sign(payload: string, secret: string): string {
	return createHmac('sha256', secret).update(payload).digest('base64url');
}

/** Cookie value: `<user>.<expiry epoch seconds>.<hmac>`. */
export function createSession(user: string, secret: string, now = Date.now()): string {
	const payload = `${user}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
	return `${payload}.${sign(payload, secret)}`;
}

/** Returns the user name for a valid, unexpired session, else null. */
export function readSession(
	value: string | undefined,
	secret: string,
	now = Date.now()
): string | null {
	if (!value) return null;
	const i = value.lastIndexOf('.');
	if (i < 0) return null;
	const payload = value.slice(0, i);
	const given = Buffer.from(value.slice(i + 1));
	const expected = Buffer.from(sign(payload, secret));
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
	const [user, exp] = payload.split('.');
	if (!user || !exp || Number(exp) * 1000 < now) return null;
	return user;
}

/** Fixed-window limiter for failed login attempts, per client address. */
export function createLimiter(max: number, windowMs: number) {
	const hits = new Map<string, { count: number; reset: number }>();
	const live = (key: string, now: number) => {
		const h = hits.get(key);
		return h && h.reset > now ? h : undefined;
	};
	return {
		blocked: (key: string, now = Date.now()) => (live(key, now)?.count ?? 0) >= max,
		fail: (key: string, now = Date.now()) => {
			const h = live(key, now);
			if (h) h.count += 1;
			else hits.set(key, { count: 1, reset: now + windowMs });
		}
	};
}
