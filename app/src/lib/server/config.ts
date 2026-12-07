import { env } from '$env/dynamic/private';

/** Admin settings. Read at request time; the admin area is off if unset. */
export function adminConfig() {
	const password = env.ADMIN_PASSWORD;
	const secret = env.SESSION_SECRET;
	if (!password || !secret || secret.length < 32) return null;
	return { user: env.ADMIN_USER || 'admin', password, secret };
}
