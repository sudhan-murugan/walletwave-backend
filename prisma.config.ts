// Settings for the Prisma CLI (generate, migrate, studio).
// Prisma 7 does not read .env by itself, so dotenv loads it here.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // process.env (not Prisma's env() helper) so that `prisma generate`, which
  // needs no database, still works before .env exists, e.g. during npm install.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
