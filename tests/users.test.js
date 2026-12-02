const { api, as, prisma, resetDatabase, createUser } = require('./helpers');

let ann;
beforeEach(async () => {
  await resetDatabase();
  ann = await createUser('Ann');
  await createUser('Bob');
});
afterAll(() => prisma.$disconnect());

const search = (email) => as(api().get('/api/users/search').query({ email }), ann);

describe('search', () => {
  test('finds an exact email and returns only public fields', async () => {
    const res = await search(' BOB@test.com ');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ name: 'Bob', email: 'bob@test.com' });
  });

  test('does not match part of an email', async () => {
    expect((await search('ob@test.com')).status).toBe(404);
  });

  test('rejects an invalid email', async () => {
    expect((await search('bob')).status).toBe(400);
  });

  test('requires a login', async () => {
    expect((await api().get('/api/users/search?email=bob@test.com')).status).toBe(401);
  });
});

describe('update me', () => {
  test('changes the name and nothing else', async () => {
    const res = await as(api().put('/api/users/me'), ann)
      .send({ name: 'Ann Tan', role: 'admin', email: 'hacked@test.com' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Ann Tan', email: 'ann@test.com', role: 'user' });
  });

  test('rejects an empty name', async () => {
    expect((await as(api().put('/api/users/me'), ann).send({ name: ' ' })).status).toBe(400);
  });
});
