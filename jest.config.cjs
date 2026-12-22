const nextJest = require('next/jest');
// Passing dir loads local Next configuration and dotenv files before setupFiles can isolate tests.
const createConfig = nextJest()({
  testEnvironment: 'node',
  roots: ['<rootDir>/tests', '<rootDir>/src'],
  testMatch: ['**/*.test.ts', '**/*.test.tsx'],
  testPathIgnorePatterns: ['/node_modules/', '/.next/', '/tests/regression/'],
  modulePathIgnorePatterns: ['<rootDir>/.next/'],
  setupFiles: ['<rootDir>/tests/test-env.cjs'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
});
module.exports = async () => {
  const config = await createConfig();
  // AI SDK 7 and the Markdown ecosystem ship ESM. Compile their dependencies
  // through the same SWC transformer as application code under Jest's CJS runtime.
  config.transformIgnorePatterns = ['^.+\\.module\\.(css|sass|scss)$'];
  return config;
};
