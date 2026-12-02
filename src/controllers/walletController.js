const walletService = require('../services/walletService');

// The wallet always comes from the logged-in user, never from the request, so
// nobody can read or top up someone else's wallet.
async function getWallet(req, res) {
  res.json({ wallet: await walletService.getWallet(req.user.id) });
}

async function topUp(req, res) {
  res.status(201).json(await walletService.topUp(req.user.id, req.body.amount));
}

module.exports = { getWallet, topUp };
