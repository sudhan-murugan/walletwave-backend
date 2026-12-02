const { body } = require('express-validator');
const { emailRule, nameRule } = require('./common');

const registerRules = [
  nameRule(),
  emailRule('email'),
  body('password')
    .isString().withMessage('Password is required').bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes, so reject longer passwords.
    .custom((value) => Buffer.byteLength(value) <= 72).withMessage('Password is too long'),
];

const loginRules = [
  emailRule('email'),
  body('password').isString().withMessage('Password is required').bail()
    .notEmpty().withMessage('Password is required'),
];

module.exports = { registerRules, loginRules };
