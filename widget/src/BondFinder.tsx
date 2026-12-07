import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { formatAmount, searchBonds, type SearchResult } from './api';

type Props = { apiBase: string; state: string };

type Status =
	| { kind: 'idle' }
	| { kind: 'loading' }
	| { kind: 'done'; result: SearchResult; q: string }
	| { kind: 'error'; message: string };

export function BondFinder({ apiBase, state }: Props) {
	const id = useId();
	const [q, setQ] = useState('');
	const [status, setStatus] = useState<Status>({ kind: 'idle' });
	const inflight = useRef<AbortController | null>(null);

	useEffect(() => () => inflight.current?.abort(), []);

	async function onSubmit(e: FormEvent) {
		e.preventDefault();
		inflight.current?.abort();
		const ctrl = new AbortController();
		inflight.current = ctrl;
		setStatus({ kind: 'loading' });
		try {
			const result = await searchBonds(apiBase, state, q, ctrl.signal);
			setStatus({ kind: 'done', result, q: q.trim() });
		} catch (err) {
			if (ctrl.signal.aborted) return;
			setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Search failed' });
		}
	}

	return (
		<div className="bf">
			<form className="bf-form" onSubmit={onSubmit} role="search">
				<label htmlFor={`${id}-q`}>Find license bonds ({state})</label>
				<div className="bf-row">
					<input
						id={`${id}-q`}
						type="search"
						value={q}
						maxLength={100}
						placeholder="e.g. notary, car dealer"
						onChange={(e) => setQ(e.target.value)}
					/>
					<button type="submit" disabled={status.kind === 'loading'}>
						Search
					</button>
				</div>
			</form>
			<div className="bf-results" aria-live="polite">
				{status.kind === 'loading' && <p>Searching…</p>}
				{status.kind === 'error' && <p role="alert">{status.message}</p>}
				{status.kind === 'done' && (
					<>
						<p>
							{status.result.count} {status.result.count === 1 ? 'bond' : 'bonds'}
							{status.q ? ` matching “${status.q}”` : ''}
						</p>
						<ul>
							{status.result.bonds.map((b) => (
								<li key={`${b.state}/${b.slug}`}>
									<a
										href={new URL(`/${b.state.toLowerCase()}/${b.slug}`, apiBase).href}
										target="_blank"
										rel="noopener"
									>
										{b.bondName}
									</a>
									<span className="bf-amount">{formatAmount(b)}</span>
								</li>
							))}
						</ul>
					</>
				)}
			</div>
			<p className="bf-note">
				Informational. The licensing agency&apos;s current requirement controls.
			</p>
		</div>
	);
}
