const { amountRule } = require('./common');
const { toDecimal } = require('../utils/money');

const MAX_TOPUP = '10000.00';

const topupRules = [
  amountRule().bail()
    .custom((value) => toDecimal(value).lte(MAX_TOPUP)).withMessage(`Amount must not exceed ${MAX_TOPUP}`),
];

module.exports = { topupRules };
