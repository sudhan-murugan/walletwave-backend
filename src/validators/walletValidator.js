const { body } = require('express-validator');
const { toDecimal } = require('../utils/money');

const MAX_TOPUP = '10000.00';

const topupRules = [
  body('amount')
    .isString().withMessage('Amount must be a string, for example "10.50"').bail()
    .matches(/^\d{1,12}(\.\d{1,2})?$/).withMessage('Amount must be a number with at most 2 decimal places').bail()
    .custom((value) => toDecimal(value).gt(0)).withMessage('Amount must be greater than zero')
    .custom((value) => toDecimal(value).lte(MAX_TOPUP)).withMessage(`Amount must not exceed ${MAX_TOPUP}`),
];

module.exports = { topupRules };
