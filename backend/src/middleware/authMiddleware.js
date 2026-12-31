const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const ApiError = require('../utils/ApiError');
async function protect(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  const denied = new ApiError(401, 'Please log in again', 'UNAUTHENTICATED');
  let claims;
  try {
    claims = jwt.verify(token, req.app.locals.secret, { algorithms: ['HS256'] });
  } catch {
    throw denied;
  }
  const customer = await Customer.findById(claims.id);
  if (!customer || claims.version !== customer.sessionVersion) throw denied;
  req.customer = customer;
  next();
}
module.exports = { protect };
