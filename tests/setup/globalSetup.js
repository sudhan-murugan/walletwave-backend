const { execFileSync } = require('node:child_process');
const testDatabaseUrl = require('./testDatabase');

// Creates the test database if needed and applies the real migrations to it.
module.exports = () => {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
    stdio: 'pipe',
  });
};
