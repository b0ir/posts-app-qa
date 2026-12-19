/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testRegex: '\\.spec\\.ts$',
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
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
    '!src/**/*.spec.ts',
    '!src/generated/**',
  ],
  coverageReporters: ['text', 'text-summary', 'lcov', 'json-summary'],
  coverageThreshold: { global: { lines: 90, branches: 90 } },
};
