const { body } = require('express-validator');
const { emailRule, amountRule } = require('./common');

const transferRules = [
  emailRule('recipientEmail'),
  amountRule(),
  body('note')
    .optional({ values: 'null' })
    .isString().withMessage('Note must be text').bail()
    .stripLow()
    .trim()
    .isLength({ max: 140 }).withMessage('Note must be at most 140 characters'),
];

module.exports = { transferRules };
