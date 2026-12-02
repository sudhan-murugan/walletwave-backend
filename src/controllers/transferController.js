const transferService = require('../services/transferService');

// The sender is always the logged-in user, never taken from the request.
async function createTransfer(req, res) {
  res.status(201).json(await transferService.transfer(req.user, req.body));
}

module.exports = { createTransfer };
