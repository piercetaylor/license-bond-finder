import { error } from '@sveltejs/kit';
import { jurisdiction } from '$lib/schema';
import { getBond } from '$lib/server/bonds';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const state = jurisdiction.parse(params.state.toUpperCase());
	const bond = await getBond(db(), state, params.bond);
	if (!bond) error(404, 'Bond not found');
	return { bond };
};
