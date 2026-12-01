import { builtinRules } from 'eslint/use-at-your-own-risk';
import piecioshkaRules from 'eslint-config-piecioshka/parts/rules.js';
import importPlugin from 'eslint-plugin-import';
import jsdoc from 'eslint-plugin-jsdoc';
import prettierRecommended from 'eslint-plugin-prettier/recommended';
import smellsPlugin from 'eslint-plugin-smells';
import todoWithLabel from 'eslint-plugin-todo-with-label';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// eslint-config-piecioshka still lists rules that ESLint 10 removed.
const piecioshka = Object.fromEntries(
  Object.entries(piecioshkaRules).filter(([name]) => builtinRules.has(name)),
);

// eslint-plugin-smells exports bare functions, the pre-ESLint 9 rule format.
const smells = {
  rules: Object.fromEntries(
    Object.entries(smellsPlugin.rules).map(([name, create]) => [
      name,
      { meta: { type: 'suggestion', schema: [] }, create },
    ]),
  ),
};

export default [
  {
    ignores: ['coverage/', 'dist/', 'types/', 'tmp/', '.superpowers/'],
  },
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.node,
        ...globals.commonjs,
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'off',
    },
    rules: piecioshka,
  },
  jsdoc.configs['flat/recommended'],
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ['**/*.ts'],
  })),
  prettierRecommended,
  {
    plugins: {
      import: importPlugin,
      smells,
      'todo-with-label': todoWithLabel,
    },
    rules: {
      indent: ['error', 2],
      'no-magic-numbers': 'off',
      'default-case': 'off',
      'object-curly-newline': 'off',
      'no-console': 'off',
      'no-undefined': 'off',
      'id-blacklist': 'off',

      'smells/no-switch': 'off',
      'smells/no-complex-switch-case': 'error',
      'smells/no-setinterval': 'off',
      'smells/no-this-assign': 'error',

      'import/first': 'error',
      'import/newline-after-import': 'error',
      'import/no-duplicates': 'error',
      'import/no-extraneous-dependencies': 'error',

      'todo-with-label/has-valid-pattern': 'error',

      // TypeScript already documents parameters and return types.
      'jsdoc/require-jsdoc': 'off',
      'jsdoc/require-param': 'off',
      'jsdoc/require-returns': 'off',
    },
  },
];
