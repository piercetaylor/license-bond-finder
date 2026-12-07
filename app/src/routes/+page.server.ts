import { jurisdiction } from '$lib/schema';
import { coveredStates, searchBonds } from '$lib/server/bonds';
import { db } from '$lib/server/db';
import { stateShapes } from '$lib/server/map';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const states = (await coveredStates(db())).filter((s) => s.state !== 'US');
	const parsed = jurisdiction.safeParse(url.searchParams.get('state')?.toUpperCase());
	const q = url.searchParams.get('q')?.trim() ?? '';
	const searched = url.searchParams.has('state');

	if (!searched || !parsed.success) {
		return {
			states,
			shapes: stateShapes(),
			state: states[0]?.state ?? 'MO',
			q,
			results: null,
			invalid: searched
		};
	}
	return {
		states,
		shapes: stateShapes(),
		state: parsed.data,
		q,
		results: await searchBonds(db(), parsed.data, q),
		invalid: false
	};
};
