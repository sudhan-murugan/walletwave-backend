const jwt = require('jsonwebtoken');
const { api, as, prisma, resetDatabase, createUser } = require('./helpers');

const ann = { name: 'Ann', email: 'ann@test.com', password: 'correct horse 9' };
const register = (data = ann) => api().post('/api/auth/register').send(data);
const login = (data) => api().post('/api/auth/login').send(data);

beforeEach(resetDatabase);
afterAll(() => prisma.$disconnect());

describe('health', () => {
  test('returns ok', async () => {
    const res = await api().get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('register', () => {
  test('creates a user with an empty SGD wallet', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Ann', email: 'ann@test.com', role: 'user' });
    expect(JSON.stringify(res.body)).not.toContain('asswordHash');

    const wallet = await prisma.wallet.findUnique({ where: { userId: res.body.user.id } });
    expect(wallet.balance.toFixed(2)).toBe('0.00');
    expect(wallet.currency).toBe('SGD');
  });

  test('stores a hash, not the password', async () => {
    await register();
    const user = await prisma.user.findUnique({ where: { email: ann.email } });
    expect(user.passwordHash).toMatch(/^\$2b\$12\$/);
  });

  test('ignores a role in the request', async () => {
    const res = await register({ ...ann, role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  test('rejects an email that is taken, ignoring case', async () => {
    await register();
    const res = await register({ ...ann, email: 'ANN@test.com' });
    expect(res.status).toBe(409);
    expect(await prisma.user.count()).toBe(1);
  });

  test('reports every invalid field', async () => {
    const res = await register({ name: '', email: 'x', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(['name', 'email', 'password']);
  });

  test('rejects a password longer than bcrypt can use', async () => {
    const res = await register({ ...ann, password: 'a'.repeat(73) });
    expect(res.status).toBe(400);
  });
});

describe('login', () => {
  test('returns a token that works', async () => {
    await register();
    const res = await login({ email: 'ANN@test.com', password: ann.password });
    expect(res.status).toBe(200);
    const me = await as(api().get('/api/auth/me'), res.body);
    expect(me.body.user.email).toBe(ann.email);
  });

  test('gives the same answer for a wrong password and an unknown email', async () => {
    await register();
    const wrong = await login({ email: ann.email, password: 'nope' });
    const unknown = await login({ email: 'nobody@test.com', password: 'nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  test('requires both fields', async () => {
    expect((await login({})).status).toBe(400);
  });
});

describe('token checks', () => {
  const me = (token) => as(api().get('/api/auth/me'), { token });

  test('rejects a missing token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
  });

  test('rejects expired, forged and unsigned tokens', async () => {
    const user = await createUser('Ann');
    const options = { subject: user.id };
    const expired = jwt.sign({}, process.env.JWT_SECRET, { ...options, expiresIn: -10 });
    const forged = jwt.sign({}, 'some-other-secret-that-is-not-ours', options);
    const unsigned = jwt.sign({}, '', { ...options, algorithm: 'none' });
    for (const token of [expired, forged, unsigned, 'nonsense']) {
      expect((await me(token)).status).toBe(401);
    }
  });

  test('rejects the token of a deleted user', async () => {
    const user = await createUser('Ann');
    await prisma.wallet.delete({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
    expect((await me(user.token)).status).toBe(401);
  });
});

describe('roles', () => {
  test.each(['/api/admin/users', '/api/admin/transactions'])('%s is for admins only', async (path) => {
    const user = await createUser('Ann');
    const admin = await createUser('Root', { role: 'admin' });
    expect((await api().get(path)).status).toBe(401);
    expect((await as(api().get(path), user)).status).toBe(403);
    expect((await as(api().get(path), admin)).status).toBe(200);
  });

  test('the user list contains no password hashes', async () => {
    const admin = await createUser('Root', { role: 'admin' });
    const res = await as(api().get('/api/admin/users'), admin);
    expect(res.body.users).toHaveLength(1);
    expect(res.body.users[0]).not.toHaveProperty('passwordHash');
  });
});
