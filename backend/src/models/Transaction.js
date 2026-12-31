const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true },
    type: { type: String, enum: ['INTRA_BANK', 'INTER_BANK'], required: true },
    status: { type: String, enum: ['PENDING', 'SUCCESS', 'FAILED'], default: 'PENDING' },
    amount: Number, // Legacy naira records only
    amountKobo: {
      type: Number,
      required: true,
      min: 100,
      max: 100000000,
      validate: Number.isSafeInteger,
    },
    idempotencyKey: { type: String, required: true },
    nextCheckAt: Date,
    narration: { type: String, default: '' },

    // Sender (denormalized — the value at time of transfer)
    senderAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    senderAccountNumber: { type: String, required: true },
    senderName: { type: String, required: true },

    // Receiver (denormalized)
    receiverAccountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', default: null },
    receiverAccountNumber: { type: String, required: true },
    receiverName: { type: String, required: true },
    receiverBankName: { type: String, default: null },

    // Correlation with Nibss
    nibssTransactionId: { type: String, default: null },
    failureReason: { type: String, default: null },

    // Who initiated — for data isolation queries
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

transactionSchema.index(
  { customerId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
transactionSchema.index({ customerId: 1, createdAt: -1, _id: -1 });
transactionSchema.index({ receiverAccountId: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model('Transaction', transactionSchema);
