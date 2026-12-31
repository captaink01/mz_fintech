const Customer = require('../models/Customer');
const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');
const { parse, register, login } = require('../validators/input');
function customerView(c) {
  return {
    id: c._id,
    email: c.email,
    firstName: c.firstName,
    lastName: c.lastName,
    isVerified: c.isVerified,
    hasBvn: !!c.bvn,
    hasNin: !!c.nin,
  };
}
exports.customerView = customerView;
exports.register = async (req, res) => {
  const customer = await Customer.create(parse(register, req.body));
  res.status(201).json({ customer: customerView(customer) });
};
exports.login = async (req, res) => {
  const { email, password } = parse(login, req.body);
  const customer = await Customer.findOne({ email }).select('+password');
  if (!customer || !(await customer.comparePassword(password)))
    throw new ApiError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  const token = jwt.sign(
    { id: customer.id, version: customer.sessionVersion },
    req.app.locals.secret,
    { expiresIn: '1h' },
  );
  res.json({ token, customer: customerView(customer) });
};
exports.logout = async (req, res) => {
  await Customer.updateOne({ _id: req.customer._id }, { $inc: { sessionVersion: 1 } });
  res.sendStatus(204);
};
exports.getMe = (req, res) => res.json({ customer: customerView(req.customer) });
