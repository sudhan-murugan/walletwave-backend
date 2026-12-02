const { validationResult } = require('express-validator');

// Runs after the validator rules and stops the request if any of them failed.
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  res.status(400).json({
    message: 'Validation failed',
    errors: result.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg })),
  });
}

module.exports = validate;
