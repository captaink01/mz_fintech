const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema(
  {
    accountNumber: { type: String, required: true, unique: true },
    accountName: { type: String, required: true },
    bankCode: { type: String, required: true },
    balance: Number, // Legacy naira snapshots only
    balanceKobo: { type: Number, min: 0, validate: Number.isSafeInteger },
    balanceCheckedAt: Date,

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      unique: true, // ← one account per customer, enforced at the DB level
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Account', accountSchema);
