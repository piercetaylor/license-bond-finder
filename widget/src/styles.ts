/** Styles live in the shadow root, so host-page CSS cannot change them and vice versa. */
export const css = `
:host { all: initial; display: block; font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1b1f24; }
.bf { border: 1px solid #d5dae0; border-radius: 8px; padding: 12px 14px; background: #fff; max-width: 32rem; }
label { display: block; font-weight: 600; margin-bottom: 6px; }
.bf-row { display: flex; gap: 8px; }
input { flex: 1; min-width: 0; padding: 7px 9px; font: inherit; border: 1px solid #4a5360; border-radius: 6px; }
button { padding: 7px 14px; font: inherit; font-weight: 600; color: #fff; background: #0b5cad; border: 1px solid #0b5cad; border-radius: 6px; cursor: pointer; }
button:disabled { opacity: 0.6; cursor: default; }
:focus-visible { outline: 3px solid #b35c00; outline-offset: 2px; }
ul { list-style: none; padding: 0; margin: 6px 0 0; }
li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-top: 1px solid #eef0f3; }
a { color: #0b5cad; }
.bf-amount { font-weight: 600; white-space: nowrap; }
.bf-results p { margin: 8px 0 0; }
.bf-note { margin: 10px 0 0; font-size: 12px; color: #4a5360; }
`;
