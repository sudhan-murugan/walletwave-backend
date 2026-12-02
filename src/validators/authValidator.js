const { body } = require('express-validator');

// .bail() stops at the first failure, so later rules can rely on earlier ones.
const email = () =>
  body('email')
    .isString().withMessage('Email is required').bail()
    .trim()
    .toLowerCase() // so Ann@x.com and ann@x.com are one account
    .isEmail().withMessage('Enter a valid email');

const registerRules = [
  body('name')
    .isString().withMessage('Name is required').bail()
    .stripLow() // removes control characters, which PostgreSQL may reject
    .trim()
    .isLength({ min: 1, max: 80 }).withMessage('Name must be 1 to 80 characters'),
  email(),
  body('password')
    .isString().withMessage('Password is required').bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes, so reject longer passwords.
    .custom((value) => Buffer.byteLength(value) <= 72).withMessage('Password is too long'),
];

const loginRules = [
  email(),
  body('password').isString().withMessage('Password is required').bail()
    .notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
