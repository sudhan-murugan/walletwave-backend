// OpenAPI 3 description of the API. Swagger UI turns it into the interactive
// documentation at /api/docs; the raw spec is at /api/docs.json.

// Shorthands, so each endpoint below only states what is special about it.
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ content: { 'application/json': { schema } } });
const ok = (description, schema) => ({ description, ...json(schema) });
const errors = (...codes) => Object.fromEntries(codes.map((c) => [c, { $ref: `#/components/responses/${c}` }]));
const loggedIn = { security: [{ bearerAuth: [] }] };
const body = (schema) => ({ required: true, ...json(schema) });

const listParameters = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
  { name: 'type', in: 'query', schema: { type: 'string', enum: ['topup', 'transfer'] } },
  { name: 'from', in: 'query', description: 'First day, inclusive (Singapore time)', schema: { type: 'string', format: 'date' } },
  { name: 'to', in: 'query', description: 'Last day, inclusive (Singapore time)', schema: { type: 'string', format: 'date' } },
];

const description = `
A digital wallet: users top up a balance and send money to each other.

**Authentication.** Register or log in to get a token, click **Authorize** and paste it.
Tokens last one day.

**Money.** Amounts are strings such as \`"10.50"\`, never JSON numbers, so they are never
rounded by floating-point arithmetic. Balances are stored as \`DECIMAL(14,2)\`. The currency is SGD.

**Transfers are atomic and locked.** In one database transaction the API locks both wallets
(\`SELECT ... FOR UPDATE\`, always in the same order), checks the balance, debits, credits and
records the transfer. Simultaneous transfers cannot overdraw a balance, and if any step fails
nothing changes.

**Errors** are JSON: \`{ "message": "..." }\`, plus an \`errors\` list of \`{ field, message }\`
when validation fails.
`;

module.exports = {
  openapi: '3.0.3',
  info: { title: 'WalletWave API', version: '1.0.0', description },
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'Auth' }, { name: 'Wallet' }, { name: 'Transfers' }, { name: 'Transactions' },
    { name: 'Users' }, { name: 'Admin', description: 'Read-only, for the admin role' }, { name: 'Health' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Check that the server is running',
        responses: { 200: ok('Running', { type: 'object', properties: { status: { type: 'string', example: 'ok' } } }) },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account and its wallet',
        description: 'The user and the empty wallet are created together, in one transaction. New accounts always have the `user` role.',
        requestBody: body({
          type: 'object',
          required: ['name', 'email', 'password'],
          properties: {
            name: { type: 'string', maxLength: 80, example: 'Ann Tan' },
            email: { type: 'string', format: 'email', example: 'ann@example.com' },
            password: { type: 'string', minLength: 8, description: 'At most 72 bytes', example: 'correct horse 9' },
          },
        }),
        responses: {
          201: ok('Created and logged in', ref('Session')),
          ...errors(400),
          409: { description: 'Email is already registered', ...json(ref('Error')) },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in',
        requestBody: body({
          type: 'object',
          required: ['email', 'password'],
          properties: {
            email: { type: 'string', format: 'email', example: 'ann@example.com' },
            password: { type: 'string', example: 'correct horse 9' },
          },
        }),
        responses: {
          200: ok('Logged in', ref('Session')),
          ...errors(400),
          401: { description: 'Incorrect email or password (the same answer for both)', ...json(ref('Error')) },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'], summary: 'The logged-in user', ...loggedIn,
        responses: { 200: ok('The user', { type: 'object', properties: { user: ref('User') } }), ...errors(401) },
      },
    },
    '/api/wallet': {
      get: {
        tags: ['Wallet'], summary: 'My balance', ...loggedIn,
        responses: { 200: ok('My wallet', { type: 'object', properties: { wallet: ref('Wallet') } }), ...errors(401, 404) },
      },
    },
    '/api/wallet/topup': {
      post: {
        tags: ['Wallet'],
        summary: 'Add money (simulated, no real payment)',
        description: 'The balance increase and its transaction record are saved in one database transaction.',
        ...loggedIn,
        requestBody: body({
          type: 'object', required: ['amount'],
          properties: { amount: { ...ref('Money'), description: 'From 0.01 to 10000.00' } },
        }),
        responses: { 201: ok('Added', ref('MoneyMoved')), ...errors(400, 401) },
      },
    },
    '/api/transfers': {
      post: {
        tags: ['Transfers'],
        summary: 'Send money to another user',
        description: 'Atomic and row-locked; see the introduction above. Rejected transfers change nothing and are not recorded.',
        ...loggedIn,
        requestBody: body({
          type: 'object',
          required: ['recipientEmail', 'amount'],
          properties: {
            recipientEmail: { type: 'string', format: 'email', example: 'bob@example.com' },
            amount: ref('Money'),
            note: { type: 'string', maxLength: 140, nullable: true, example: 'Lunch' },
          },
        }),
        responses: {
          201: ok('Sent. Only your own balance is returned.', ref('MoneyMoved')),
          400: { description: 'Invalid input, or sending to yourself', ...json(ref('ValidationError')) },
          ...errors(401),
          404: { description: 'Recipient not found', ...json(ref('Error')) },
          409: { description: 'Insufficient balance', ...json(ref('Error')) },
        },
      },
    },
    '/api/transactions': {
      get: {
        tags: ['Transactions'], summary: 'My transactions, newest first', ...loggedIn,
        parameters: listParameters,
        responses: {
          200: ok('One page', {
            type: 'object',
            properties: { transactions: { type: 'array', items: ref('MyTransaction') }, pagination: ref('Pagination') },
          }),
          ...errors(400, 401),
        },
      },
    },
    '/api/transactions/spending': {
      get: {
        tags: ['Transactions'],
        summary: 'Money I sent per day, last 30 days',
        description: 'Days run midnight to midnight in Singapore time. Days without spending have a total of "0.00".',
        ...loggedIn,
        responses: {
          200: ok('Daily totals, oldest first', {
            type: 'object',
            properties: {
              days: {
                type: 'array',
                items: { type: 'object', properties: { date: { type: 'string', format: 'date' }, total: ref('Money') } },
              },
              total: ref('Money'),
            },
          }),
          ...errors(401),
        },
      },
    },
    '/api/users/search': {
      get: {
        tags: ['Users'],
        summary: 'Find a recipient by exact email',
        description: 'Only an exact match is returned, so the user list cannot be browsed.',
        ...loggedIn,
        parameters: [{ name: 'email', in: 'query', required: true, schema: { type: 'string', format: 'email' } }],
        responses: { 200: ok('Found', { type: 'object', properties: { user: ref('PublicUser') } }), ...errors(400, 401, 404) },
      },
    },
    '/api/users/me': {
      put: {
        tags: ['Users'], summary: 'Change my name', ...loggedIn,
        requestBody: body({ type: 'object', required: ['name'], properties: { name: { type: 'string', maxLength: 80 } } }),
        responses: { 200: ok('Updated', { type: 'object', properties: { user: ref('User') } }), ...errors(400, 401) },
      },
    },
    '/api/admin/users': {
      get: {
        tags: ['Admin'], summary: 'All users', ...loggedIn,
        responses: { 200: ok('All users', { type: 'object', properties: { users: { type: 'array', items: ref('User') } } }), ...errors(401, 403) },
      },
    },
    '/api/admin/transactions': {
      get: {
        tags: ['Admin'], summary: 'All transactions', ...loggedIn,
        parameters: listParameters,
        responses: {
          200: ok('One page', {
            type: 'object',
            properties: { transactions: { type: 'array', items: ref('AdminTransaction') }, pagination: ref('Pagination') },
          }),
          ...errors(400, 401, 403),
        },
      },
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Money: { type: 'string', pattern: '^\\d{1,12}(\\.\\d{1,2})?$', example: '10.50' },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['user', 'admin'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PublicUser: {
        type: 'object',
        properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' } },
      },
      Session: { type: 'object', properties: { token: { type: 'string' }, user: ref('User') } },
      Wallet: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          balance: { ...ref('Money') },
          currency: { type: 'string', example: 'SGD' },
        },
      },
      Transaction: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          type: { type: 'string', enum: ['topup', 'transfer'] },
          amount: ref('Money'),
          status: { type: 'string', enum: ['completed', 'failed'] },
          note: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      MoneyMoved: {
        type: 'object',
        properties: {
          wallet: ref('Wallet'),
          transaction: {
            allOf: [ref('Transaction')],
            properties: { recipient: { ...ref('PublicUser'), description: 'Transfers only' } },
          },
        },
      },
      MyTransaction: {
        allOf: [ref('Transaction')],
        properties: {
          direction: { type: 'string', enum: ['in', 'out'] },
          counterparty: { ...ref('PublicUser'), nullable: true, description: 'The other person; null for a top-up' },
        },
      },
      AdminTransaction: {
        allOf: [ref('Transaction')],
        properties: {
          sender: { ...ref('PublicUser'), nullable: true, description: 'null for a top-up' },
          receiver: ref('PublicUser'),
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' }, totalPages: { type: 'integer' },
        },
      },
      Error: { type: 'object', properties: { message: { type: 'string' } } },
      ValidationError: {
        type: 'object',
        properties: {
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: { field: { type: 'string', example: 'amount' }, message: { type: 'string' } },
            },
          },
        },
      },
    },
    responses: {
      400: { description: 'Invalid input', ...json(ref('ValidationError')) },
      401: { description: 'Missing, invalid or expired token', ...json(ref('Error')) },
      403: { description: 'Admins only', ...json(ref('Error')) },
      404: { description: 'Not found', ...json(ref('Error')) },
    },
  },
};
