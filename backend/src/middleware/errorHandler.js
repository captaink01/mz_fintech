const ApiError = require('../utils/ApiError');
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  let error = err;
  if (err.code === 11000) error = new ApiError(409, 'A record already exists', 'DUPLICATE');
  if (err.type === 'entity.parse.failed' || err.name === 'ValidationError')
    error = new ApiError(400, 'Invalid request', 'INVALID_INPUT');
  if (err.type === 'entity.too.large')
    error = new ApiError(413, 'Request too large', 'BODY_TOO_LARGE');
  if (!(error instanceof ApiError))
    error = new ApiError(500, 'Something went wrong', 'INTERNAL_ERROR');
  if (error.statusCode >= 500)
    console.error(
      JSON.stringify({
        event: 'request_error',
        requestId: req.id,
        status: error.statusCode,
        code: error.code,
      }),
    );
  res
    .status(error.statusCode)
    .json({ message: error.message, code: error.code, requestId: req.id });
}
module.exports = errorHandler;
