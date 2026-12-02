const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const userFields = require('../utils/userFields');
const { verifyToken } = require('../utils/jwt');

// Authentication: WHO is calling? Expects "Authorization: Bearer <token>".
async function auth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication required');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }

  // Load the user every time, so a deleted account or a changed role takes
  // effect immediately rather than when the token expires.
  const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: userFields });
  if (!user) throw new AppError(401, 'Invalid or expired token');

  req.user = user;
  next();
}

module.exports = auth;
