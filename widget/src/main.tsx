import { createRoot } from 'react-dom/client';
import { BondFinder } from './BondFinder';
import { css } from './styles';

/**
 * Mounts on every `<div data-bond-finder data-state="MO">`. The API base is the
 * origin this script was loaded from, or `data-api` if set.
 */
const script = document.currentScript as HTMLScriptElement | null;
const defaultBase = script ? new URL(script.src).origin : window.location.origin;

function mountAll() {
	document.querySelectorAll<HTMLElement>('[data-bond-finder]').forEach((el) => {
		if (el.shadowRoot) return;
		const state = (el.dataset.state ?? 'MO').toUpperCase();
		const apiBase = el.dataset.api ?? defaultBase;
		const shadow = el.attachShadow({ mode: 'open' });
		const style = document.createElement('style');
		style.textContent = css;
		const root = document.createElement('div');
		shadow.append(style, root);
		createRoot(root).render(<BondFinder apiBase={apiBase} state={state} />);
	});
}

if (document.readyState === 'loading') {
	document.addEventListener('DOMContentLoaded', mountAll);
} else {
	mountAll();
}
