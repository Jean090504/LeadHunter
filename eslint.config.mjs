import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/src/generated/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['services/*/src/**/*.ts', 'apps/web/src/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/explicit-function-return-type': 'error',
    },
  },
);
