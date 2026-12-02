const { matchedData } = require('express-validator');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const userFields = require('../utils/userFields');

// Exact match only: a partial search would let anyone browse the user list.
async function search(req, res) {
  // In Express 5, req.query is read-only, so the cleaned-up value (trimmed and
  // lower-cased by the validator) comes from matchedData instead.
  const { email } = matchedData(req);
  const user = await prisma.user.findUnique({ where: { email }, select: { name: true, email: true } });
  if (!user) throw new AppError(404, 'No user found with that email');
  res.json({ user });
}

async function updateMe(req, res) {
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { name: req.body.name }, // only the name: never spread req.body here
    select: userFields,
  });
  res.json({ user });
}

module.exports = { search, updateMe };
