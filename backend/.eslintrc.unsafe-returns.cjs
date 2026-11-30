// Run after dependency installation and Prisma generation so typed rules can resolve imports.
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint'],
  ignorePatterns: ['src/generated/**'],
  rules: {
    '@typescript-eslint/no-unsafe-return': 'error',
  },
};
