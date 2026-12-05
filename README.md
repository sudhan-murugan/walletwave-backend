# WalletWave: Backend

REST API for WalletWave, a digital wallet where users top up a balance, send money to each other and see their history and spending.

The focus is **moving money safely**: every money movement is one database transaction, transfers lock the wallets they touch, and automated tests prove that simultaneous transfers cannot overdraw a balance.

- **Frontend:** [walletwave-frontend](https://github.com/sudhan-murugan/walletwave-frontend)
- **Live demo:** https://walletwave-2twq.onrender.com
- **Live API docs:** https://walletwave-api.onrender.com/api/docs
- **API docs:** Swagger UI at `/api/docs` (raw spec at `/api/docs.json`)

The free hosting sleeps when idle, so the first request can take up to a minute.

## Tech stack

| Area | Tools |
| --- | --- |
| Runtime | Node.js 24, Express 5 |
| Database | PostgreSQL 16, Prisma 7 (with the `pg` driver adapter) |
| Auth | JWT, bcrypt, role-based access |
| Validation | express-validator |
| Docs | OpenAPI 3, Swagger UI |
| Tests | Jest, Supertest, a real PostgreSQL test database |
| Deployment | Docker, Render (web service + PostgreSQL) |

## Features

- Register (creates the user and the wallet together) and log in with a JWT.
- Wallet balance in SGD, and simulated top-ups.
- Transfers by email, with a note: atomic, row-locked and validated.
- Transaction history with type and date filters and stable pagination.
- Daily spending totals for the last 30 days, in Singapore time.
- Admin role with read-only access to all users and transactions.
- Consistent JSON errors with the right status: 400, 401, 403, 404, 409.

## How transfers stay safe

`POST /api/transfers` runs in [transferService.js](src/services/transferService.js). Everything below is **one database transaction**: it all happens, or none of it does.

```mermaid
sequenceDiagram
    participant API
    participant DB as PostgreSQL
    API->>DB: BEGIN
    API->>DB: SELECT both wallets ... ORDER BY id FOR UPDATE
    Note over DB: Both rows locked. Other transfers or top-ups<br/>touching them wait here.
    API->>API: balance >= amount? If not: 409, ROLLBACK
    API->>DB: UPDATE sender: balance - amount
    API->>DB: UPDATE recipient: balance + amount
    API->>DB: INSERT the transaction record
    API->>DB: COMMIT (releases the locks)
```

1. **Atomicity.** The debit, the credit and the record are in one transaction. If any step fails, PostgreSQL rolls back all of them, so money can never leave one wallet without arriving in the other.
2. **No double-spending.** Without a lock, two transfers could both read a balance of 100, both decide 80 is affordable, and both succeed. `SELECT ... FOR UPDATE` makes the second transfer wait until the first commits, and then it reads the new balance of 20 and is rejected.
3. **No deadlocks.** Ann → Bob and Bob → Ann at the same moment could each lock one wallet and wait forever for the other. Both wallets are always locked in the same order (`ORDER BY id`), which makes that impossible.
4. **Exact money.** Balances are `DECIMAL(14,2)` in PostgreSQL and Prisma `Decimal` in code. Amounts travel as strings such as `"10.50"`, so JavaScript floating point (where `0.1 + 0.2 !== 0.3`) never touches them.
5. **A last line of defence.** Database `CHECK` constraints reject a negative balance and a zero or negative amount, even if a future code change has a bug.

Top-ups use a single `UPDATE ... SET balance = balance + x` and the transaction record, also in one transaction.

**The tests prove it.** [transfers.test.js](tests/transfers.test.js) runs against a real PostgreSQL database:

- 30 simultaneous transfers of 10 from a balance of 100: exactly 10 succeed, 20 get `409`, and the final balances are exact.
- Opposite transfers and top-ups all at once: no deadlocks, and no money lost.
- A failure forced at the last step (recording the transaction) leaves both balances unchanged.

To check that these tests would catch a bug, they were run with the row lock removed: the concurrency tests failed.

## Architecture

```mermaid
flowchart LR
    Client[React app] -->|HTTPS + JWT| Routes
    subgraph Express API
        Routes --> MW[auth / role / validate]
        MW --> Controllers --> Services
    end
    Services -->|Prisma| DB[(PostgreSQL)]
```

- **Routes** map URLs to controllers and attach middleware: `auth` checks the JWT, `role` checks permissions, `validate` reports express-validator errors.
- **Controllers** deal only with HTTP: read the request, call a service, send the response.
- **Services** hold the business rules and the database transactions, so they are reusable and testable.
- **Errors** are thrown as `AppError(status, message)` and turned into JSON by one central handler. Unexpected errors return a generic `500` and never leak details.
- **Security:** bcrypt password hashes, JWTs pinned to HS256, the user loaded on every request (so a deleted user's token stops working at once), helmet headers, and CORS limited to the frontend's origin. Email lookup is exact-match only, so the user list cannot be browsed.

## Database

| Table | Main columns |
| --- | --- |
| `users` | id, name, email (unique), password_hash, role (`user`/`admin`), created_at |
| `wallets` | id, user_id (unique, one wallet per user), balance `DECIMAL(14,2)`, currency (`SGD`), created_at |
| `transactions` | id, type (`topup`/`transfer`), amount, sender_wallet_id (null for a top-up), receiver_wallet_id, status, note, created_at |

IDs are UUIDs. Times are stored as UTC timestamps; the connection is forced to UTC so the server's own timezone setting cannot shift them.

## API

Send the token as `Authorization: Bearer <token>`. Full details and a "Try it out" button are in Swagger at `/api/docs`.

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

- Amounts are strings with at most 2 decimal places. Top-ups are simulated: no real payment is taken.
- Dates (`from`, `to`) are `YYYY-MM-DD`, both inclusive, in Singapore time.
- Registration always creates a `user`. To make an admin in development:

  ```sql
  UPDATE users SET role = 'admin' WHERE email = 'you@example.com';
  ```

## Running locally

Requires Node.js 22.18+ (22.x) or 24.11+, and PostgreSQL.

1. Create a database user and database (choose your own password):

   ```bash
   sudo -u postgres psql -c "CREATE ROLE walletwave LOGIN CREATEDB PASSWORD 'your_password';"
   sudo -u postgres createdb -O walletwave walletwave
   ```

   `CREATEDB` lets `prisma migrate dev` and the tests create their own databases. Use it for local development only.

2. Install and configure:

   ```bash
   npm install
   cp .env.example .env   # then set DATABASE_URL, TEST_DATABASE_URL and JWT_SECRET
   ```

3. Create the tables and start:

   ```bash
   npm run prisma:deploy
   npm run dev
   ```

Check it: `curl http://localhost:5000/health` returns `{"status":"ok"}`, and the docs are at http://localhost:5000/api/docs.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start with auto-restart |
| `npm start` | Start normally |
| `npm test` | Run the tests |
| `npm run prisma:migrate` | Create a migration after a schema change (development) |
| `npm run prisma:deploy` | Apply existing migrations |
| `npm run prisma:generate` | Regenerate the Prisma client |

## Environment variables

| Name | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT` | API port (default 5000) |
| `DATABASE_URL` | PostgreSQL connection string (required) |
| `TEST_DATABASE_URL` | Database for the tests only; its name must end in `_test` |
| `JWT_SECRET` | Signs login tokens, at least 32 characters (required) |
| `JWT_EXPIRES_IN` | Token lifetime (default `1d`) |
| `CLIENT_URL` | Frontend origin allowed by CORS |

## Tests

```bash
npm test
```

78 tests with Jest and Supertest cover auth and roles, top-ups, transfers (including atomicity and concurrency), history, spending, user search, and the API docs. They run against a real PostgreSQL database, because locking and transactions cannot be tested properly with mocks.

`npm test` creates the test database if needed, applies the migrations, and **deletes all its data** before every test. It refuses to run on a database whose name does not end in `_test`.

## Deployment (Render)

[render.yaml](render.yaml) describes the API (built from the [Dockerfile](Dockerfile)) and a PostgreSQL database, both in Singapore.

1. In the Render dashboard: **New > Blueprint**, pick this repository, and apply it.
2. When asked for `CLIENT_URL`, enter the frontend's URL. If it doesn't exist yet, enter a placeholder and change it later under the service's **Environment** tab.
3. Check `https://<your-api>.onrender.com/health` returns `{"status":"ok"}`.

Every start runs `prisma migrate deploy` first, so new migrations are applied automatically. `JWT_SECRET` is generated by Render.

On the free plan, the API sleeps after 15 minutes without traffic and the first request then takes up to a minute. A free database expires 30 days after creation.

To check the image locally (requires Docker):

```bash
docker build -t walletwave-api .
docker run -p 5000:5000 --env-file .env walletwave-api
```

Inside a container, `localhost` in `DATABASE_URL` means the container itself; use `host.docker.internal` (Docker Desktop) or run with `--network host` (Linux).

## Project structure

```
prisma/           schema and migrations
src/config        environment and Prisma client
src/routes        URL -> controller mapping
src/controllers   HTTP request/response handling
src/services      business logic and database transactions
src/middleware    auth, roles, validation, errors
src/validators    request validation rules
src/utils         money, JWT and error helpers
src/docs          OpenAPI specification
tests/            automated tests
Dockerfile        production image
render.yaml       Render Blueprint
```

## Possible next steps

- Rate limiting on login and registration.
- An idempotency key on top-ups and transfers, so a retried request can never pay twice.
- Continuous integration that runs the tests on every push.
