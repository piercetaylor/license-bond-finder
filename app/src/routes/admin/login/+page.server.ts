import { fail, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import {
	COOKIE,
	SESSION_SECONDS,
	createLimiter,
	createSession,
	passwordMatches
} from '$lib/server/auth';
import { adminConfig } from '$lib/server/config';
import type { Actions, PageServerLoad } from './$types';

const limiter = createLimiter(5, 60_000);

/** Only same-site admin paths are valid redirect targets. */
const safeNext = (next: string | null) =>
	next && /^\/admin(\/[\w/-]*)?$/.test(next) ? next : '/admin/review';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.admin) redirect(303, safeNext(url.searchParams.get('next')));
	return { enabled: adminConfig() !== null };
};

export const actions: Actions = {
	default: async ({ request, cookies, url, getClientAddress }) => {
		const cfg = adminConfig();
		if (!cfg) return fail(503, { message: 'Admin is not configured on this server.' });
		const client = getClientAddress();
		if (limiter.blocked(client)) {
			return fail(429, { message: 'Too many attempts. Wait a minute and try again.' });
		}
		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		if (!passwordMatches(password, cfg.password)) {
			limiter.fail(client);
			return fail(400, { message: 'Wrong password.' });
		}
		cookies.set(COOKIE, createSession(cfg.user, cfg.secret), {
			path: '/admin',
			httpOnly: true,
			sameSite: 'strict',
			secure: !dev,
			maxAge: SESSION_SECONDS
		});
		redirect(303, safeNext(url.searchParams.get('next')));
	}
};
