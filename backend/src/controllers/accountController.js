const accounts = require('../services/accountService');
const { naira } = require('../utils/money');
const { parse, accountNumber } = require('../validators/input');
function accountView(account) {
  const { id, accountNumber, accountName, bankCode, createdAt, balanceCheckedAt } = account;
  return {
    id,
    accountNumber,
    accountName,
    bankCode,
    createdAt,
    balanceCheckedAt,
    balance: naira(account.balanceKobo ?? accounts.readBalance(account.balance)),
  };
}
exports.createAccount = async (req, res) => {
  const account = await accounts.openAccount(req.customer, req.app.locals.provider);
  res.status(201).json({ account: accountView(account) });
};
exports.getMyAccount = async (req, res) => {
  res.json({
    account: {
      ...accountView(await accounts.findAccount(req.customer)),
      demoRecipient: req.app.locals.provider.demoRecipient,
    },
  });
};
exports.getBalance = async (req, res) => {
  const account = await accounts.findAccount(req.customer);
  const balance = await accounts.refresh(account, req.app.locals.provider);
  res.json({ accountNumber: account.accountNumber, balance });
};
exports.nameEnquiry = async (req, res) => {
  await accounts.findAccount(req.customer);
  res.json(
    await accounts.recipient(
      parse(accountNumber, req.params.accountNumber),
      req.app.locals.provider,
    ),
  );
};
