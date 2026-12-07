import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { jurisdiction } from '$lib/schema';
import { searchBonds } from '$lib/server/bonds';
import { db } from '$lib/server/db';
import type { RequestHandler } from './$types';

const query = z.object({
	state: z
		.string()
		.transform((s) => s.toUpperCase())
		.pipe(jurisdiction),
	q: z.string().trim().max(100).optional()
});

const headers = {
	'access-control-allow-origin': '*',
	'cache-control': 'public, max-age=300, stale-while-revalidate=3600'
};

/** GET /api/bonds?state=MO&q=dealer. Approved records only. */
export const GET: RequestHandler = async ({ url }) => {
	const parsed = query.safeParse(Object.fromEntries(url.searchParams));
	if (!parsed.success) {
		return json(
			{
				error:
					'Pass state as a two-letter code, e.g. ?state=MO. q is optional, up to 100 characters.'
			},
			{ status: 400, headers: { 'access-control-allow-origin': '*' } }
		);
	}
	const { state, q } = parsed.data;
	const bonds = await searchBonds(db(), state, q);
	return json({ state, q: q ?? null, count: bonds.length, bonds }, { headers });
};
