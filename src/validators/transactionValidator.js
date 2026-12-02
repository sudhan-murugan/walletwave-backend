const { query } = require('express-validator');

// Query values are text. isString() also rejects repeats such as ?page=1&page=2.
const wholeNumber = (field, max) =>
  query(field).optional()
    .isString().withMessage(`${field} must be a number`).bail()
    .isInt({ min: 1, max }).withMessage(`${field} must be between 1 and ${max}`)
    .toInt();

const dateRule = (field) =>
  query(field).optional()
    .isString().withMessage('Enter a date as YYYY-MM-DD').bail()
    .matches(/^20\d{2}-\d{2}-\d{2}$/).withMessage('Enter a date as YYYY-MM-DD').bail()
    .isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Enter a date as YYYY-MM-DD');

const listRules = [
  wholeNumber('page', 100000),
  wholeNumber('limit', 100),
  query('type').optional().isString().bail().isIn(['topup', 'transfer'])
    .withMessage('Type must be topup or transfer'),
  dateRule('from'),
  dateRule('to').bail()
    // Text in YYYY-MM-DD form sorts in date order, so comparing strings works.
    .custom((to, { req }) => !req.query.from || req.query.from <= to)
    .withMessage('The end date must not be before the start date'),
];

module.exports = { listRules };
