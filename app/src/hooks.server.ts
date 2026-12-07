import { redirect, type Handle } from '@sveltejs/kit';
import { COOKIE, readSession } from '$lib/server/auth';
import { adminConfig } from '$lib/server/config';

export const handle: Handle = async ({ event, resolve }) => {
	const path = event.url.pathname;
	if (path.startsWith('/admin')) {
		const cfg = adminConfig();
		event.locals.admin = cfg ? readSession(event.cookies.get(COOKIE), cfg.secret) : null;
		if (!event.locals.admin && path !== '/admin/login') {
			redirect(303, `/admin/login?next=${encodeURIComponent(path)}`);
		}
	}
	const response = await resolve(event);
	if (path.startsWith('/admin')) {
		response.headers.set('cache-control', 'no-store');
		response.headers.set('x-robots-tag', 'noindex');
	}
	return response;
};
