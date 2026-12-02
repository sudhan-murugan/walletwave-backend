const { matchedData } = require('express-validator');
const transactionService = require('../services/transactionService');

async function list(req, res) {
  res.json(await transactionService.listMine(req.user.id, matchedData(req)));
}

async function spending(req, res) {
  res.json(await transactionService.spending(req.user.id));
}

module.exports = { list, spending };
