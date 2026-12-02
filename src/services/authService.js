const bcrypt = require('bcrypt');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const userFields = require('../utils/userFields');
const { signToken } = require('../utils/jwt');

// Each extra round doubles the hashing time, which slows down password guessing.
const SALT_ROUNDS = 12;

// Compared against when the email is unknown, so that login takes about as long
// either way and response time does not reveal which emails are registered.
const dummyHash = bcrypt.hashSync('no-such-user', SALT_ROUNDS);

async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    // Prisma runs a nested create in one transaction, so a user can never
    // exist without a wallet. The role is never taken from the request.
    const user = await prisma.user.create({
      data: { name, email, passwordHash, wallet: { create: {} } },
      select: userFields,
    });
    return { token: signToken(user.id), user };
  } catch (err) {
    // P2002 = unique constraint failed. Letting the database decide is safer than
    // checking first: two requests could both pass the check at the same time.
    if (err.code === 'P2002') throw new AppError(409, 'Email is already registered');
    throw err;
  }
}

async function login({ email, password }) {
  const record = await prisma.user.findUnique({
    where: { email },
    select: { ...userFields, passwordHash: true },
  });

  const matches = await bcrypt.compare(password, record ? record.passwordHash : dummyHash);
  // The same message for both cases, so it does not reveal which one was wrong.
  if (!record || !matches) throw new AppError(401, 'Incorrect email or password');

  const { passwordHash, ...user } = record;
  return { token: signToken(user.id), user };
}

module.exports = { register, login };
