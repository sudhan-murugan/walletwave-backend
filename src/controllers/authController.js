const authService = require('../services/authService');

// Express 5 passes errors from async functions to the error handler by itself,
// so no try/catch is needed here.
async function register(req, res) {
  res.status(201).json(await authService.register(req.body));
}

async function login(req, res) {
  res.json(await authService.login(req.body));
}

function getMe(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, getMe };
