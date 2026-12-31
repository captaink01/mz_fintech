const { randomInt } = require('node:crypto');
const Account = require('../models/Account');
const Customer = require('../models/Customer');
const { toKobo, naira } = require('../utils/money');
const ApiError = require('../utils/ApiError');

function review() {
  return new ApiError(
    409,
    'Setup is in progress or needs review. Check back before trying again.',
    'SETUP_REVIEW',
  );
}
async function claim(customer, state, verified) {
  const result = await Customer.updateOne(
    { _id: customer._id, isVerified: verified, onboardingState: { $exists: false } },
    { $set: { onboardingState: state } },
  );
  if (!result.modifiedCount) throw review();
}
async function release(customer) {
  await Customer.updateOne(
    { _id: customer._id },
    { $unset: { onboardingState: 1, pendingAccount: 1 } },
  );
}
async function handleFailure(customer, error) {
  if (error.code === 'PROVIDER_DECLINED') {
    await release(customer);
    throw error;
  }
  await Customer.updateOne({ _id: customer._id }, { $set: { onboardingState: 'REVIEW' } });
  console.warn(JSON.stringify({ event: 'onboarding_review', customerId: customer.id }));
  throw review();
}
async function verify(customer, type, provider) {
  if (customer.isVerified) throw new ApiError(409, 'Already verified', 'ALREADY_VERIFIED');
  await claim(customer, 'VERIFYING', false);
  // Generate synthetic sandbox IDs server-side. Never ask visitors for real BVN/NIN.
  const id = String(randomInt(10000000000, 100000000000));
  try {
    const { firstName, lastName, phone } = customer;
    const dob = customer.dob.toISOString().slice(0, 10);
    if (type === 'bvn') await provider.insertBvn({ bvn: id, firstName, lastName, dob, phone });
    else await provider.insertNin({ nin: id, firstName, lastName, dob });
    return await Customer.findByIdAndUpdate(
      customer._id,
      { $set: { [type]: id, isVerified: true }, $unset: { onboardingState: 1 } },
      { returnDocument: 'after' },
    );
  } catch (error) {
    return handleFailure(customer, error);
  }
}
function readBalance(value) {
  const balance = toKobo(value);
  if (balance === null) throw new ApiError(502, 'Invalid sandbox balance', 'INVALID_PROVIDER_DATA');
  return balance;
}
async function openAccount(customer, provider) {
  if (!customer.isVerified || !(customer.bvn || customer.nin))
    throw new ApiError(403, 'Verify your demo identity first', 'UNVERIFIED');
  const existing = await Account.findOne({ customerId: customer._id });
  if (existing) return existing;
  let snapshot = customer.pendingAccount?.toObject();
  if (!snapshot) {
    await claim(customer, 'OPENING', true);
    try {
      const result = await provider.createAccount({
        kycType: customer.bvn ? 'BVN' : 'NIN',
        kycID: customer.bvn || customer.nin,
        dob: customer.dob.toISOString().slice(0, 10),
      });
      const { accountNumber, accountName, bankCode } = result;
      if (!/^\d{10}$/.test(accountNumber) || !accountName || !bankCode)
        throw new Error('Invalid account response');
      snapshot = { accountNumber, accountName, bankCode, balanceKobo: readBalance(result.balance) };
      // Save the remote result before creating the local record. Retries resume here.
      await Customer.updateOne({ _id: customer._id }, { $set: { pendingAccount: snapshot } });
    } catch (error) {
      return handleFailure(customer, error);
    }
  }
  const account = await Account.findOneAndUpdate(
    { customerId: customer._id },
    { $setOnInsert: { ...snapshot, balanceCheckedAt: new Date() } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  await release(customer);
  return account;
}
async function findAccount(customer) {
  const account = await Account.findOne({ customerId: customer._id });
  if (!account) throw new ApiError(404, 'No account yet', 'NO_ACCOUNT');
  return account;
}
async function refresh(account, provider) {
  const started = new Date();
  const result = await provider.getBalance({ accountNumber: account.accountNumber });
  if (result.accountNumber != null && String(result.accountNumber) !== account.accountNumber)
    throw new ApiError(502, 'Could not confirm account balance', 'INVALID_PROVIDER_DATA');
  const balanceKobo = readBalance(result.balance);
  await Account.updateOne(
    {
      _id: account._id,
      $or: [{ balanceCheckedAt: { $exists: false } }, { balanceCheckedAt: { $lte: started } }],
    },
    { $set: { balanceKobo, balanceCheckedAt: started }, $unset: { balance: 1 } },
  );
  return naira(balanceKobo);
}
async function recipient(accountNumber, provider) {
  const data = await provider.nameEnquiry({ accountNumber });
  if (
    !data.accountName ||
    (data.accountNumber != null && String(data.accountNumber) !== accountNumber)
  )
    throw new ApiError(502, 'Could not verify this recipient', 'INVALID_PROVIDER_DATA');
  return { accountNumber, accountName: data.accountName, bankName: data.bankName };
}
module.exports = { verify, openAccount, findAccount, refresh, recipient, readBalance };
