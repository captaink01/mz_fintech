const { verify } = require('../services/accountService');
const { customerView } = require('./authController');
const { parse, empty } = require('../validators/input');
function registerIdentity(type) {
  return async (req, res) => {
    parse(empty, req.body ?? {});
    const customer = await verify(req.customer, type, req.app.locals.provider);
    res.status(201).json({ customer: customerView(customer) });
  };
}
exports.registerBvn = registerIdentity('bvn');
exports.registerNin = registerIdentity('nin');
