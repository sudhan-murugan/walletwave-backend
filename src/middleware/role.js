const AppError = require('../utils/AppError');

// Authorization: is this user ALLOWED to do it? Use after auth: role('admin').
// 401 means "we don't know who you are"; 403 means "we know, but you may not".
function role(...allowed) {
  return (req, res, next) => {
    if (!allowed.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to do this');
    }
    next();
  };
}

module.exports = role;
