// Runs before the app is loaded. dotenv never overrides variables that are already
// set, so the app connects to the test database.
const testDatabaseUrl = require('./testDatabase');

process.env.DATABASE_URL = testDatabaseUrl();
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'a-secret-used-only-by-the-automated-tests';
