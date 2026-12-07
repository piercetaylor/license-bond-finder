import { db } from '$lib/server/db';
import { queue } from '$lib/server/review';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ items: await queue(db()) });
