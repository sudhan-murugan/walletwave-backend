const { Prisma } = require('@prisma/client');

// Prisma's Decimal does exact arithmetic. JavaScript numbers do not, so amounts
// travel as strings ("10.50") in JSON and never become a JavaScript number.
const toDecimal = (value) => new Prisma.Decimal(value);
const formatMoney = (decimal) => decimal.toFixed(2);

module.exports = { toDecimal, formatMoney };
