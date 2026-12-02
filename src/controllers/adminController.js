const { matchedData } = require('express-validator');
const prisma = require('../config/prisma');
const transactionService = require('../services/transactionService');
const userFields = require('../utils/userFields');

async function listUsers(req, res) {
  const users = await prisma.user.findMany({ select: userFields, orderBy: { createdAt: 'desc' } });
  res.json({ users });
}

async function listTransactions(req, res) {
  res.json(await transactionService.listAll(matchedData(req)));
}

module.exports = { listUsers, listTransactions };
