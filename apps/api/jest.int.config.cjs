/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/test'],
  testRegex: '\\.int-spec\\.ts$',
  // Full-program compilation, not isolatedModules: per-file transpiling cannot tell an imported
  // class from a type, so decorator metadata gets `typeof X === "function" ? X : Object` guards
  // that count as untestable branches. TS151002 only warns that nodenext prefers isolatedModules.
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      { tsconfig: { isolatedModules: false }, diagnostics: { ignoreCodes: ['TS151002'] } },
    ],
  },
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  globalSetup: '<rootDir>/test/global-setup.ts',
  setupFiles: ['<rootDir>/test/use-test-database.ts'],
  // Every suite shares one database and truncates it, so suites must not run in parallel.
  maxWorkers: 1,
};
