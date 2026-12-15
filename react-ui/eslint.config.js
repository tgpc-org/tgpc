import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

/**
 * Flat ESLint config for the React build. Errors are blocking; the rules are
 * deliberately the standard TypeScript + hooks set, matching the strictness
 * of the SvelteKit app's gate in ../ui.
 */
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.ts'],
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
