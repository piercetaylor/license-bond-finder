import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

export default defineConfig(
	js.configs.recommended,
	ts.configs.recommended,
	reactHooks.configs.flat.recommended,
	prettier,
	{ languageOptions: { globals: globals.browser } }
);
