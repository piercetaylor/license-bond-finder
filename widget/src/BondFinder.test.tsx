import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BondFinder } from './BondFinder';

const reply = {
	state: 'MO',
	count: 2,
	bonds: [
		{
			state: 'MO',
			slug: 'notary-public-bond',
			bondName: 'Notary public bond',
			licenseType: 'Notary',
			amountCents: 1_000_000,
			amountText: 'ten thousand dollar',
			citation: 'RSMo 486.615'
		},
		{
			state: 'MO',
			slug: 'debt-adjuster-bond',
			bondName: 'Debt adjuster bond',
			licenseType: 'Debt adjuster',
			amountCents: null,
			amountText: 'One hundred thousand dollars otherwise',
			citation: null
		}
	]
};

afterEach(() => vi.unstubAllGlobals());

describe('BondFinder', () => {
	it('searches the API and lists results with amounts and links', async () => {
		const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(reply)));
		vi.stubGlobal('fetch', fetch);
		render(<BondFinder apiBase="https://bonds.example.com" state="MO" />);

		await userEvent.type(screen.getByLabelText('Find license bonds (MO)'), 'notary');
		await userEvent.click(screen.getByRole('button', { name: 'Search' }));

		expect(await screen.findByText('2 bonds matching “notary”')).toBeInTheDocument();
		const url = new URL(fetch.mock.calls[0]![0] as URL);
		expect(url.href).toBe('https://bonds.example.com/api/bonds?state=MO&q=notary');
		expect(screen.getByRole('link', { name: 'Notary public bond' })).toHaveAttribute(
			'href',
			'https://bonds.example.com/mo/notary-public-bond'
		);
		expect(screen.getByText('$10,000')).toBeInTheDocument();
		expect(screen.getByText('One hundred thousand dollars otherwise')).toBeInTheDocument();
	});

	it('shows an error when the API fails', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));
		render(<BondFinder apiBase="https://bonds.example.com" state="MO" />);
		await userEvent.click(screen.getByRole('button', { name: 'Search' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Search failed (500)');
	});

	it('submits with Enter from the input', async () => {
		const fetch = vi
			.fn()
			.mockResolvedValue(new Response(JSON.stringify({ ...reply, count: 0, bonds: [] })));
		vi.stubGlobal('fetch', fetch);
		render(<BondFinder apiBase="https://bonds.example.com" state="MO" />);
		await userEvent.type(screen.getByRole('searchbox'), 'zzz{Enter}');
		expect(await screen.findByText('0 bonds matching “zzz”')).toBeInTheDocument();
	});
});
