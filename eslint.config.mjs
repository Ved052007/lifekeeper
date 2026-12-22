import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
export default [
  ...nextVitals, ...nextTypescript,
  // Exclude disposable test snapshots and third-party bundles from the local Python environment.
  { ignores: ['.cache/**', '.next/**', 'node_modules/**', 'dist/**', 'build/**', 'public/pdf-worker/**', 'services/docling-api/venv/**'] },
  { files: ['**/*.cjs'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  { rules: { '@typescript-eslint/no-unused-vars': 'warn', '@typescript-eslint/no-explicit-any': 'warn', 'prefer-const': 'warn' } },
];
