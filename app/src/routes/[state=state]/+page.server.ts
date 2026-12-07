import { jurisdiction } from '$lib/schema';
import { searchBonds } from '$lib/server/bonds';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const state = jurisdiction.parse(params.state.toUpperCase());
	return { state, bonds: await searchBonds(db(), state) };
};
