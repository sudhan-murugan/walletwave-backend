const { body } = require('express-validator');
const { toDecimal } = require('../utils/money');

// Rules used by more than one route.
// .bail() stops at the first failure, so later rules can rely on earlier ones.
const emailRule = (field) =>
  body(field)
    .isString().withMessage('Email is required').bail()
    .trim()
    .toLowerCase() // so Ann@x.com and ann@x.com are one account
    .isEmail().withMessage('Enter a valid email');

const amountRule = () =>
  body('amount')
    .isString().withMessage('Amount must be a string, for example "10.50"').bail()
    .matches(/^\d{1,12}(\.\d{1,2})?$/).withMessage('Amount must be a number with at most 2 decimal places').bail()
    .custom((value) => toDecimal(value).gt(0)).withMessage('Amount must be greater than zero');

module.exports = { emailRule, amountRule };
