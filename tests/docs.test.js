const { api, prisma } = require('./helpers');

afterAll(() => prisma.$disconnect());

test('the docs page and the raw spec are served', async () => {
  const page = await api().get('/api/docs/');
  expect(page.status).toBe(200);
  expect(page.text).toContain('swagger-ui');

  const spec = await api().get('/api/docs.json');
  expect(spec.status).toBe(200);
  expect(spec.body.openapi).toBe('3.0.3');
});

test('documents exactly the API endpoints, and each one exists', async () => {
  const { body: spec } = await api().get('/api/docs.json');
  const documented = Object.entries(spec.paths)
    .flatMap(([path, methods]) => Object.keys(methods).map((m) => `${m.toUpperCase()} ${path}`))
    .sort();

  expect(documented).toEqual([
    'GET /api/admin/transactions', 'GET /api/admin/users', 'GET /api/auth/me', 'GET /api/transactions',
    'GET /api/transactions/spending', 'GET /api/users/search', 'GET /api/wallet', 'GET /health',
    'POST /api/auth/login', 'POST /api/auth/register', 'POST /api/transfers', 'POST /api/wallet/topup',
    'PUT /api/users/me',
  ]);

  // Without a token, an existing route answers 400 or 401, never "Route not found".
  for (const entry of documented) {
    const [method, path] = entry.split(' ');
    const res = await api()[method.toLowerCase()](path);
    expect(`${entry}: ${res.body.message}`).not.toMatch(/Route not found/);
  }
});

test('every $ref in the spec points to something that exists', async () => {
  const { body: spec } = await api().get('/api/docs.json');
  const refs = JSON.stringify(spec).match(/"\$ref":"[^"]+"/g);
  for (const ref of refs) {
    const target = ref.slice(10, -1).replace('#/', '').split('/')
      .reduce((node, key) => node?.[key], spec);
    expect([ref, target]).not.toEqual([ref, undefined]);
  }
});
