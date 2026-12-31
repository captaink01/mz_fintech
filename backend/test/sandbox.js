const { randomUUID, randomBytes } = require('node:crypto');
const { MongoMemoryServer } = require('mongodb-memory-server-core');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const connectDB = require('../src/config/db');
const { naira, toKobo } = require('../src/utils/money');
const ApiError = require('../src/utils/ApiError');

// Deterministic external system for local practice and CI. No credentials or network calls.
function fakeBank() {
  const identities = new Map();
  const accounts = new Map([
    [
      '9999999999',
      { accountNumber: '9999999999', accountName: 'Amina Demo', bankCode: '001', funds: 0 },
    ],
  ]);
  function lookup(number) {
    const account = accounts.get(number);
    if (!account) throw new ApiError(404, 'Recipient not found', 'PROVIDER_NOT_FOUND');
    return account;
  }
  return {
    demoRecipient: '9999999999',
    calls: 0,
    opened: 0,
    async insertBvn({ bvn, firstName, lastName }) {
      identities.set(bvn, firstName + ' ' + lastName);
    },
    async insertNin({ nin, firstName, lastName }) {
      identities.set(nin, firstName + ' ' + lastName);
    },
    async createAccount({ kycID }) {
      this.opened++;
      const accountNumber = String(1000000000 + accounts.size);
      const account = {
        accountNumber,
        accountName: identities.get(kycID),
        bankCode: '002',
        funds: 1500000,
      };
      accounts.set(accountNumber, account);
      return { ...account, balance: naira(account.funds) };
    },
    async nameEnquiry({ accountNumber }) {
      return { ...lookup(accountNumber), bankName: 'Practice Bank' };
    },
    async getBalance({ accountNumber }) {
      return { balance: naira(lookup(accountNumber).funds) };
    },
    async initiateTransfer({ from, to, amount }) {
      this.calls++;
      const sender = lookup(from),
        receiver = lookup(to),
        value = toKobo(amount);
      if (sender.funds < value) return { status: 'FAILED' };
      sender.funds -= value;
      receiver.funds += value;
      return { transactionId: randomUUID(), status: 'SUCCESS', from, to, amount };
    },
    async getTransaction() {
      return { status: 'PENDING' };
    },
  };
}
async function sandbox(origin = 'http://localhost:5173') {
  const db = await MongoMemoryServer.create({ binary: { version: '8.0.14' } });
  const bank = fakeBank();
  const config = {
    CLIENT_URL: [origin],
    TRUST_PROXY_HOPS: 0,
    JWT_SECRET: randomBytes(32).toString('hex'),
  };
  const app = createApp(config, bank);
  await connectDB(db.getUri());
  return {
    app,
    bank,
    config,
    close: async () => {
      await mongoose.disconnect();
      await db.stop();
    },
  };
}
module.exports = { sandbox };
