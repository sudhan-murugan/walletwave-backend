require('dotenv').config({ quiet: true });

// Tests delete all data, so refuse to run on anything but a *_test database.
function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL in .env to run the tests');
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must name a database ending in _test');
  }
  return url;
}

module.exports = testDatabaseUrl;
