const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');

async function start() {
  // Connections are opened lazily, so run a real query to prove the database works.
  await prisma.$queryRaw`SELECT 1`;
  console.log('Database connected');

  const server = app.listen(env.port, (err) => {
    if (err) {
      console.error('Could not start server:', err.message);
      process.exit(1);
    }
    console.log(`Server running on http://localhost:${env.port}`);
  });

  // Graceful shutdown: finish in-flight requests, then close the database pool.
  const shutdown = () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Startup failed:', err.message);
  process.exit(1);
});
