import eslint from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';
import prettierConfig from 'eslint-config-prettier';

export default [
  eslint.configs.recommended,
  {
    ignores: ['dist/', 'node_modules/', '*.js', '*.d.ts', 'eslint.config.mjs'],
  },
  {
    files: [
      'src/**/*.{ts,tsx}',
      'services/guideline-intake/src/**/*.ts',
      'scripts/experiments/gradient-fidelity/**/*.ts',
    ],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        console: 'readonly',
        window: 'readonly',
        document: 'readonly',
        parent: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        localStorage: 'readonly',
        figma: 'readonly',
        __html__: 'readonly',
        Map: 'readonly',
        Set: 'readonly',
        Promise: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        Blob: 'readonly',
        File: 'readonly',
        FileReader: 'readonly',
        HTMLElement: 'readonly',
        HTMLInputElement: 'readonly',
        HTMLButtonElement: 'readonly',
        Event: 'readonly',
        MouseEvent: 'readonly',
        KeyboardEvent: 'readonly',
        CustomEvent: 'readonly',
        MutationObserver: 'readonly',
        ResizeObserver: 'readonly',
        IntersectionObserver: 'readonly',
        requestAnimationFrame: 'readonly',
        cancelAnimationFrame: 'readonly',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      ...reactPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off', // TypeScript handles prop validation
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'prefer-const': 'error',
      'no-var': 'error',
      'no-undef': 'off', // TypeScript handles this
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[property.name='source'][object.type='Identifier'][object.name=/^(event|evt|e)$/]",
          message:
            'Figma does not deliver plugin replies from window.parent, so checking event.source drops every reply (Grids never loaded from Sep 24 to Dec 6). Match the requestId and validate the payload instead.',
        },
      ],
    },
  },
  {
    // These three components intentionally synchronize draft, reset, tag, and
    // focus state with external dialog inputs. Keep the exception narrow until
    // their lifecycle is redesigned around keyed component state.
    files: [
      'src/components/ColorSystemGenericPlanReviewV2.tsx',
      'src/components/ColorSystemBuilder.tsx',
      'src/components/SaveGridModal.tsx',
    ],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  prettierConfig,
];
