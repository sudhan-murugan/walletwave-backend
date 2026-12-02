const jwt = require('jsonwebtoken');
const env = require('../config/env');

// A JWT is signed, not encrypted: anyone can read it, but only our secret can
// produce a valid signature. So it carries just the user id ("sub" = subject).
function signToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: userId,
    expiresIn: env.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

// Throws if the token is expired, malformed or was not signed by us.
function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };
