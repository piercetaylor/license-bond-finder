import { redirect } from '@sveltejs/kit';
import { COOKIE } from '$lib/server/auth';
import type { Actions } from './$types';

export const actions: Actions = {
	default: ({ cookies }) => {
		cookies.delete(COOKIE, { path: '/admin' });
		redirect(303, '/');
	}
};
