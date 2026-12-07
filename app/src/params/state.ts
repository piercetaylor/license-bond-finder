import type { ParamMatcher } from '@sveltejs/kit';
import { JURISDICTIONS } from '$lib/schema';

const codes = new Set<string>(JURISDICTIONS.map((j) => j.toLowerCase()));

/** Lowercase two-letter code in the URL, e.g. /mo. */
export const match: ParamMatcher = (param) => codes.has(param);
