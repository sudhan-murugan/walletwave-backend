// Prisma `select` for user data that is safe to return: never the passwordHash.
module.exports = { id: true, name: true, email: true, role: true, createdAt: true };
