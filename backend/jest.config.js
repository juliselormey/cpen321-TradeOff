module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // API suites share a database and reset its tables between tests.
  maxWorkers: 1,
  // Database-backed no-mock suites reset shared tables, so test files must not overlap.
  maxWorkers: 1,
  // Source files take priority over compiled JavaScript left beside them.
  moduleFileExtensions: ['ts', 'tsx', 'mts', 'cts', 'js', 'mjs', 'cjs', 'jsx', 'json', 'node'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: { module: 'commonjs', sourceMap: true } }],
  },
  // Prisma's generated TypeScript uses .js extensions for NodeNext imports.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setupEnv.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  collectCoverage: true,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'text-summary'],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/coverage/',
    '/src/generated/',
    '/src/index.ts',
    '/src/db.ts',
    '/src/prisma/db.ts',
    '/src/market/dev.ts'
  ],
};
