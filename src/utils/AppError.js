// An expected error with an HTTP status, e.g. new AppError(404, 'User not found').
// The central error handler turns it into a JSON response.
class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = AppError;
