import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/**
 * Flat ESLint config for the portal: React client, API worker, and build
 * scripts. Errors are blocking; the rules are deliberately the standard
 * TypeScript + hooks set.
 */
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Node-side code: the API worker and the build scripts.
    files: ['worker/**/*.ts', 'scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, caches: 'readonly' } },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.ts', 'worker/**/*.ts'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Reset-on-prop-change (drawer fetch, "load more" reset, URL sync) is a
      // deliberate pattern in this codebase; the compiler-era rule flags it.
      // Cascading-render risk is accepted where the alternative is threading a
      // key or a ref through every consumer.
      'react-hooks/set-state-in-effect': 'off',
      // Date.now() inside a stats-keyed memo is the freshness computation, not
      // impure render output.
      'react-hooks/purity': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
);
