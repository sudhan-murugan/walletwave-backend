# WalletWave: Backend

REST API for WalletWave, a digital wallet where users top up a balance and send money to each other.

Frontend: [walletwave-frontend](https://github.com/sudhan-murugan/walletwave-frontend)

> Work in progress. Phase 1 (project scaffold) is done.

## Tech stack

Node.js, Express 5, PostgreSQL, Prisma 7

## Setup

Requires Node.js 22.18+ (22.x) or 24.11+, and PostgreSQL.

1. Create a database user and database (choose your own password):

   ```bash
   sudo -u postgres psql -c "CREATE ROLE walletwave LOGIN CREATEDB PASSWORD 'your_password';"
   sudo -u postgres createdb -O walletwave walletwave
   ```

   `CREATEDB` is for local development only: `prisma migrate dev` needs it to create a temporary shadow database.

2. Install and configure:

   ```bash
   npm install
   cp .env.example .env   # then set your password in DATABASE_URL
   ```

3. Run:

   ```bash
   npm run dev
   ```

Check it: `curl http://localhost:5000/health` returns `{"status":"ok"}`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start with auto-restart |
| `npm start` | Start normally |
| `npm run prisma:generate` | Regenerate the Prisma client |

## Environment variables

| Name | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT` | API port (default 5000) |
| `DATABASE_URL` | PostgreSQL connection string (required) |
| `CLIENT_URL` | Frontend origin allowed by CORS |

## Structure

```
prisma/           schema and migrations
src/config        environment and Prisma client
src/routes        URL -> controller mapping
src/controllers   HTTP request/response handling
src/services      business logic and database transactions
src/middleware    auth, roles, validation, errors
src/validators    request validation rules
src/docs          OpenAPI specification
tests/            automated tests
```
