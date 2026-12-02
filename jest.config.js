module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  globalSetup: './tests/setup/globalSetup.js', // once, before everything
  setupFiles: ['./tests/setup/env.js'], // before each test file
  maxWorkers: 1, // all files share one database, so run them one at a time
};
