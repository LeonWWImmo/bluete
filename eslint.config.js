import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'data/source', 'dev-dist', 'public', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // Läuft in Scriptable auf dem iPhone, nicht im Browser.
    files: ['src/widget/**'],
    languageOptions: {
      globals: Object.fromEntries(
        [
          'args',
          'config',
          'Color',
          'Data',
          'FileManager',
          'Font',
          'Image',
          'ListWidget',
          'Script',
          'Size',
          'WebView',
        ].map((name) => [name, 'readonly']),
      ),
    },
  },
  {
    files: ['android/*.mjs', 'scripts/**', 'data/**', 'tests/**', '*.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
);
