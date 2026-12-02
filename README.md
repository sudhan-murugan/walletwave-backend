# WalletWave: Backend

REST API for WalletWave, a digital wallet where users top up a balance and send money to each other.

Frontend: [walletwave-frontend](https://github.com/sudhan-murugan/walletwave-frontend)

> Work in progress. Phases 1 (scaffold), 2 (auth), 3 (wallet and top-up), 4 (transfers), 5 (user search and profile), 6 (history and analytics) and 7 (tests) are done.

## Tech stack

Node.js, Express 5, PostgreSQL, Prisma 7, JWT, bcrypt, express-validator, Jest, Supertest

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
   cp .env.example .env   # then set DATABASE_URL and JWT_SECRET
   ```

3. Create the tables and run:

   ```bash
   npm run prisma:deploy
   npm run dev
   ```

Check it: `curl http://localhost:5000/health` returns `{"status":"ok"}`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start with auto-restart |
| `npm start` | Start normally |
| `npm test` | Run the tests |
| `npm run prisma:generate` | Regenerate the Prisma client |
| `npm run prisma:migrate` | Create a migration after a schema change (development) |
| `npm run prisma:deploy` | Apply existing migrations |

## Environment variables

| Name | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT` | API port (default 5000) |
| `DATABASE_URL` | PostgreSQL connection string (required) |
| `TEST_DATABASE_URL` | Database for the tests only. Its name must end in `_test` |
| `CLIENT_URL` | Frontend origin allowed by CORS |
| `JWT_SECRET` | Signs login tokens, at least 32 characters (required) |
| `JWT_EXPIRES_IN` | Token lifetime (default `1d`) |

## API

Send the token as `Authorization: Bearer <token>`.

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Server status |
| `POST /api/auth/register` | Public | Create a user and wallet, returns a token |
| `POST /api/auth/login` | Public | Returns a token |
| `GET /api/auth/me` | Logged in | Current user |
| `GET /api/users/search?email=` | Logged in | Find a recipient by exact email |
| `PUT /api/users/me` | Logged in | Change your name |
| `GET /api/wallet` | Logged in | Balance and currency |
| `POST /api/wallet/topup` | Logged in | Add money: `{"amount": "10.50"}`, up to 10000.00 |
| `POST /api/transfers` | Logged in | Send money: `{"recipientEmail", "amount", "note"}` |
| `GET /api/transactions` | Logged in | My transactions. Optional: `page`, `limit`, `type`, `from`, `to` |
| `GET /api/transactions/spending` | Logged in | Money sent per day, last 30 days |
| `GET /api/admin/users` | Admin | List all users |
| `GET /api/admin/transactions` | Admin | All transactions, same options as above |

Dates (`from`, `to`) are `YYYY-MM-DD` and both inclusive, in Singapore time.

Amounts are strings with at most 2 decimal places, so they never become floating-point numbers. Top-ups are simulated: no real payment is taken.

Registration always creates a `user`. To make an admin in development:

```sql
UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
```

## Tests

`npm test` creates the test database if needed, applies the migrations, and **deletes all its data** before every test. It refuses to run on a database whose name does not end in `_test`.

The transfer tests prove that a failed step rolls everything back, and that simultaneous transfers can neither overdraw a balance nor deadlock.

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
