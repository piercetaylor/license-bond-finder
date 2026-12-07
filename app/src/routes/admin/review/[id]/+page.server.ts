import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { extractedBond } from '$lib/schema';
import { db } from '$lib/server/db';
import { decide, getForReview } from '$lib/server/review';
import type { Actions, PageServerLoad } from './$types';

const id = (raw: string) => {
	const n = Number(raw);
	if (!Number.isInteger(n) || n < 1) error(404, 'Not found');
	return n;
};

export const load: PageServerLoad = async ({ params }) => {
	const item = await getForReview(db(), id(params.id));
	if (!item) error(404, 'Not found');
	return item;
};

const blankToNull = (v: FormDataEntryValue | null) => {
	const s = String(v ?? '').trim();
	return s === '' ? null : s;
};

/** Form fields to an ExtractedBond. Amount is entered in whole dollars. */
function fromForm(form: FormData) {
	const dollars = blankToNull(form.get('amountDollars'));
	return extractedBond.safeParse({
		bondName: String(form.get('bondName') ?? ''),
		licenseType: String(form.get('licenseType') ?? ''),
		activityKeywords: String(form.get('activityKeywords') ?? '')
			.split(',')
			.map((k) => k.trim())
			.filter(Boolean),
		amountCents: dollars === null ? null : Math.round(Number(dollars.replace(/[$,]/g, '')) * 100),
		amountText: blankToNull(form.get('amountText')),
		obligee: blankToNull(form.get('obligee')),
		agency: blankToNull(form.get('agency')),
		citation: blankToNull(form.get('citation')),
		evidenceQuote: String(form.get('evidenceQuote') ?? '')
	});
}

function act(action: 'save' | 'approve' | 'reject'): Actions[string] {
	return async ({ request, params, locals }) => {
		const form = await request.formData();
		const parsed = fromForm(form);
		if (!parsed.success) return fail(400, { message: z.prettifyError(parsed.error) });
		const result = await decide(
			db(),
			id(params.id),
			locals.admin!,
			action,
			parsed.data,
			String(form.get('reason') ?? '')
		);
		if (!result.ok) return fail(400, { message: result.message });
		if (action === 'save') return { saved: true };
		redirect(303, '/admin/review');
	};
}

export const actions: Actions = {
	save: act('save'),
	approve: act('approve'),
	reject: act('reject')
};
