const { body } = require('express-validator');
const { toDecimal } = require('../utils/money');

// Rules used by more than one route.
// .bail() stops at the first failure, so later rules can rely on earlier ones.
// `location` is body or query: where in the request the field is.
const emailRule = (field, location = body) =>
  location(field)
    .isString().withMessage('Email is required').bail()
    .trim()
    .toLowerCase() // so Ann@x.com and ann@x.com are one account
    .isEmail().withMessage('Enter a valid email');

const nameRule = () =>
  body('name')
    .isString().withMessage('Name is required').bail()
    .stripLow() // removes control characters, which PostgreSQL may reject
    .trim()
    .isLength({ min: 1, max: 80 }).withMessage('Name must be 1 to 80 characters');

const amountRule = () =>
  body('amount')
    .isString().withMessage('Amount must be a string, for example "10.50"').bail()
    .matches(/^\d{1,12}(\.\d{1,2})?$/).withMessage('Amount must be a number with at most 2 decimal places').bail()
    .custom((value) => toDecimal(value).gt(0)).withMessage('Amount must be greater than zero');

module.exports = { emailRule, nameRule, amountRule };
