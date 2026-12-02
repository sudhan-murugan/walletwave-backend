const prisma = require('../config/prisma');
const userFields = require('../utils/userFields');

async function listUsers(req, res) {
  const users = await prisma.user.findMany({ select: userFields, orderBy: { createdAt: 'desc' } });
  res.json({ users });
}

module.exports = { listUsers };
