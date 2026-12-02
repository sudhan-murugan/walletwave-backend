const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const env = require('./env');

// One shared client for the whole app: each PrismaClient owns a connection pool,
// so creating one per request would exhaust PostgreSQL's connections.
const adapter = new PrismaPg({ connectionString: env.databaseUrl });
const prisma = new PrismaClient({ adapter });

module.exports = prisma;
