const Transaction = require('../models/Transaction');
const service = require('../services/transactionService');
const rules = require('../validators/input');
const ApiError = require('../utils/ApiError');
const { naira, toKobo } = require('../utils/money');
function view(tx) {
  const {
    reference,
    type,
    status,
    narration,
    senderAccountNumber,
    senderName,
    receiverAccountNumber,
    receiverName,
    receiverBankName,
    createdAt,
    failureReason,
  } = tx;
  return {
    reference,
    type,
    status,
    narration,
    senderAccountNumber,
    senderName,
    receiverAccountNumber,
    receiverName,
    receiverBankName,
    createdAt,
    failureReason,
    amount: naira(tx.amountKobo ?? toKobo(tx.amount)),
  };
}
exports.initiateTransfer = async (req, res) => {
  const key = rules.parse(rules.key, req.get('Idempotency-Key'));
  const input = rules.parse(rules.transfer, req.body);
  const tx = await service.initiate(req.customer, key, input, req.app.locals.provider);
  res.status(tx.status === 'PENDING' ? 202 : 200).json({ transaction: view(tx) });
};
exports.getTransactionStatus = async (req, res) => {
  const scope = await service.ownScope(req.customer);
  const tx = await Transaction.findOne({ ...scope, reference: req.params.reference });
  if (!tx) throw new ApiError(404, 'Transaction not found', 'NOT_FOUND');
  res.json({ transaction: view(await service.reconcile(tx, req.app.locals.provider)) });
};
exports.listTransactions = async (req, res) => {
  const { page, limit, ...filters } = rules.parse(rules.history, req.query);
  const scope = { ...(await service.ownScope(req.customer)), ...filters };
  const [rows, total] = await Promise.all([
    Transaction.find(scope)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Transaction.countDocuments(scope),
  ]);
  res.json({
    transactions: rows.map(view),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
};
