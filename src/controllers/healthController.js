// Liveness check: tells a host such as Render that the server is up.
function getHealth(req, res) {
  res.json({ status: 'ok' });
}

module.exports = { getHealth };
