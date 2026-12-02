const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const env = require('./env');

// One shared client for the whole app: each PrismaClient owns a connection pool,
// so creating one per request would exhaust PostgreSQL's connections.
//
// The driver sends timestamps without a timezone, so PostgreSQL reads them in the
// connection's timezone. Forcing UTC keeps them right whatever the server's setting.
const adapter = new PrismaPg({
  connectionString: env.databaseUrl,
  options: '-c timezone=UTC',
});
const prisma = new PrismaClient({ adapter });

module.exports = prisma;
