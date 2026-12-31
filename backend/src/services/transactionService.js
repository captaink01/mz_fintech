const { randomUUID } = require('node:crypto');
const accounts = require('./accountService');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');
const ApiError = require('../utils/ApiError');
const { naira, toKobo } = require('../utils/money');

function replay(tx, input) {
  if (
    tx.receiverAccountNumber !== input.toAccountNumber ||
    tx.amountKobo !== input.amount ||
    tx.narration !== input.narration ||
    tx.receiverName !== input.recipientName
  ) {
    throw new ApiError(
      409,
      'This payment key already identifies a different transfer',
      'KEY_CONFLICT',
    );
  }
  return tx;
}
function outcome(tx, result) {
  // Unknown or conflicting evidence must never become a terminal state.
  if (
    (result.from != null && String(result.from) !== tx.senderAccountNumber) ||
    (result.to != null && String(result.to) !== tx.receiverAccountNumber) ||
    (result.amount != null && toKobo(result.amount) !== (tx.amountKobo ?? toKobo(tx.amount))) ||
    (tx.nibssTransactionId &&
      result.transactionId &&
      tx.nibssTransactionId !== String(result.transactionId))
  )
    return 'PENDING';
  return ['SUCCESS', 'FAILED'].includes(result.status) ? result.status : 'PENDING';
}
async function record(tx, result) {
  const status = outcome(tx, result);
  const changes = { status, failureReason: status === 'FAILED' ? 'Transfer declined' : null };
  if (result.transactionId && !tx.nibssTransactionId)
    changes.nibssTransactionId = String(result.transactionId);
  if (status === 'PENDING') {
    changes.failureReason =
      changes.nibssTransactionId || tx.nibssTransactionId
        ? 'Awaiting provider confirmation'
        : 'Needs manual review. Do not resend.';
    console.warn(JSON.stringify({ event: 'payment_pending', reference: tx.reference }));
  }
  const updated = await Transaction.findOneAndUpdate(
    { _id: tx._id, status: 'PENDING' },
    { $set: changes },
    { returnDocument: 'after' },
  );
  return updated || Transaction.findById(tx._id);
}
async function initiate(customer, key, input, provider) {
  const scope = { customerId: customer._id, idempotencyKey: key };
  const existing = await Transaction.findOne(scope);
  if (existing) return replay(existing, input);
  const sender = await accounts.findAccount(customer);
  const { toAccountNumber, amount, narration, recipientName } = input;
  if (sender.accountNumber === toAccountNumber)
    throw new ApiError(400, 'Cannot transfer to yourself', 'SELF_TRANSFER');
  const [recipient, local] = await Promise.all([
    accounts.recipient(toAccountNumber, provider),
    Account.findOne({ accountNumber: toAccountNumber }).select('_id'),
  ]);
  if (recipient.accountName !== recipientName)
    throw new ApiError(409, 'Recipient changed. Verify the account again.', 'RECIPIENT_CHANGED');
  let tx;
  try {
    // Only the winner of the unique insert may submit to the provider.
    tx = await Transaction.create({
      ...scope,
      reference: 'TX-' + randomUUID(),
      amountKobo: amount,
      narration,
      type: local ? 'INTRA_BANK' : 'INTER_BANK',
      senderAccountId: sender._id,
      senderAccountNumber: sender.accountNumber,
      senderName: sender.accountName,
      receiverAccountId: local?._id,
      receiverAccountNumber: toAccountNumber,
      receiverName: recipient.accountName,
      receiverBankName: recipient.bankName,
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const winner = await Transaction.findOne(scope);
    if (!winner) throw error;
    return replay(winner, input);
  }
  let result;
  try {
    result = await provider.initiateTransfer({
      from: sender.accountNumber,
      to: toAccountNumber,
      amount: naira(amount),
    });
  } catch (error) {
    result = { status: error.code === 'PROVIDER_DECLINED' ? 'FAILED' : 'PENDING' };
  }
  return record(tx, result || {});
}
async function reconcile(tx, provider) {
  if (tx.status !== 'PENDING' || !tx.nibssTransactionId) return tx;
  // Throttle concurrent lookups across processes without locking terminal records.
  const claim = await Transaction.updateOne(
    {
      _id: tx._id,
      status: 'PENDING',
      $or: [{ nextCheckAt: { $exists: false } }, { nextCheckAt: { $lte: new Date() } }],
    },
    { $set: { nextCheckAt: new Date(Date.now() + 15000) } },
  );
  if (!claim.modifiedCount) return Transaction.findById(tx._id);
  let result;
  try {
    result = await provider.getTransaction({ transactionId: tx.nibssTransactionId });
  } catch {
    return tx;
  }
  return record(tx, result || {});
}
async function ownScope(customer) {
  const account = await Account.findOne({ customerId: customer._id }).select('_id');
  const parties = [{ customerId: customer._id }];
  if (account) parties.push({ receiverAccountId: account._id });
  return { $or: parties };
}
module.exports = { initiate, reconcile, ownScope };
