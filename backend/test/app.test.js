const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { sandbox } = require('./sandbox');
const { toKobo, naira } = require('../src/utils/money');
const { readConfig } = require('../src/config/env');
const Account = require('../src/models/Account');
const Transaction = require('../src/models/Transaction');
let demo, api, a, b, c, recipient, reference;
const credentials = { email: 'ada@example.com', password: 'my-test-passphrase' };
const profile = {
  ...credentials,
  firstName: 'Ada',
  lastName: 'Example',
  phone: '08000000010',
  dob: '1994-05-01',
};
function auth(call, token = a) {
  return call.set('Authorization', 'Bearer ' + token);
}
async function register(fields) {
  await api.post('/api/auth/register').send(fields).expect(201);
  const login = await api
    .post('/api/auth/login')
    .send({ email: fields.email, password: fields.password })
    .expect(200);
  return login.body.token;
}
function send(key = randomUUID(), fields = {}, token = a) {
  return auth(api.post('/api/transfers'), token)
    .set('Idempotency-Key', key)
    .send({ toAccountNumber: recipient, recipientName: 'John Example', amount: '2.50', ...fields });
}
before(async () => {
  demo = await sandbox();
  api = request(demo.app);
  a = await register(profile);
  b = await register({
    ...profile,
    email: 'john@example.com',
    firstName: 'John',
    phone: '08000000011',
  });
  c = await register({ ...profile, email: 'lee@example.com', phone: '08000000012' });
  await auth(api.post('/api/onboarding/bvn')).send({}).expect(201);
  await auth(api.post('/api/accounts')).expect(201);
  await auth(api.post('/api/onboarding/nin'), b).send({}).expect(201);
  recipient = (await auth(api.post('/api/accounts'), b).expect(201)).body.account.accountNumber;
});
beforeEach(() => {
  api = request(require('../src/app')(demo.config, demo.bank));
});
after(async () => {
  await demo?.close();
});
test('configuration fails closed before listening', () => {
  assert.throws(() => readConfig({ JWT_SECRET: 'short' }), /JWT_SECRET/);
});
test('decimal conversion is exact and rejects invalid values', () => {
  assert.equal(toKobo('123.45'), 12345);
  assert.equal(naira(1001), '10.01');
  for (const v of [true, {}, '3.001', Infinity, -1, '2e3']) assert.equal(toKobo(v), null);
});
test('reject duplicate, invalid and unauthenticated requests', async () => {
  await api.post('/api/auth/register').send(profile).expect(409);
  await api
    .post('/api/auth/register')
    .send({ ...profile, password: 'x' })
    .expect(400);
  await api
    .post('/api/auth/login')
    .send({ ...credentials, password: 'bad' })
    .expect(401);
  await api.get('/api/transfers').expect(401);
  await auth(
    api.get('/api/auth/me'),
    jwt.sign({ id: jwt.decode(a).id }, demo.config.JWT_SECRET, { expiresIn: -1 }),
  ).expect(401);
  await auth(api.post('/api/accounts'), c).expect(403);
  await auth(api.post('/api/onboarding/bvn')).send({ bvn: '12345678901' }).expect(400);
});
test('profile survives login, unique account creation and local write recovery', async (t) => {
  const newUser = await register({ ...profile, email: 'setup@example.com', phone: '08000000015' });
  await auth(api.post('/api/onboarding/bvn'), newUser).send({}).expect(201);
  const login = await api
    .post('/api/auth/login')
    .send({ ...credentials, email: 'setup@example.com' })
    .expect(200);
  assert.equal(login.body.customer.hasBvn, true);
  assert.equal(login.body.customer.bvn, undefined);
  const opened = demo.bank.opened;
  const write = t.mock.method(Account, 'findOneAndUpdate', async () => {
    throw Error('simulated database failure');
  });
  await auth(api.post('/api/accounts'), newUser).expect(500);
  write.mock.restore();
  await auth(api.post('/api/accounts'), newUser).expect(201);
  await auth(api.post('/api/accounts'), newUser).expect(201);
  assert.equal(demo.bank.opened, opened + 1);
});
test('self transfers, stale names, invalid amounts and filters are blocked', async () => {
  const own = (await auth(api.get('/api/accounts/me'))).body.account.accountNumber;
  await send(undefined, { toAccountNumber: own }).expect(400);
  await send(undefined, { recipientName: 'Stale' }).expect(409);
  for (const amount of [true, 0.001, 0]) await send(undefined, { amount }).expect(400);
  await auth(api.get('/api/transfers?status=BAD')).expect(400);
  assert.equal(demo.bank.calls, 0);
});
test('concurrent submissions pay once, and changed instructions conflict', async () => {
  const key = randomUUID();
  const results = await Promise.all([send(key), send(key)]);
  reference = results[0].body.transaction.reference;
  assert.equal(results[1].body.transaction.reference, reference);
  assert.equal(demo.bank.calls, 1);
  await send(key, { amount: '4' }).expect(409);
  const received = await auth(api.get('/api/accounts/balance'), b);
  assert.equal(received.body.balance, '15002.50');
  assert.equal((await Transaction.findOne({ reference })).amountKobo, 250);
});
test('both participants can see a receipt, unrelated users cannot', async () => {
  reference = (await send().expect(200)).body.transaction.reference;
  for (const token of [a, b]) {
    await auth(api.get('/api/transfers/' + reference), token).expect(200);
    const list = await auth(api.get('/api/transfers?status=SUCCESS&limit=1'), token);
    assert.equal(list.body.transactions[0].reference, reference);
  }
  await auth(api.get('/api/transfers/' + reference), c).expect(404);
  assert.deepEqual((await auth(api.get('/api/transfers'), c)).body.transactions, []);
});
test('provider pending resolves by reference and never resubmits', async (t) => {
  t.mock.method(demo.bank, 'initiateTransfer', async () => ({
    status: 'PENDING',
    transactionId: 'test-id',
  }));
  const pending = await send().expect(202);
  const lookup = t.mock.method(demo.bank, 'getTransaction', async () => ({
    status: 'SUCCESS',
    transactionId: 'test-id',
  }));
  const url = '/api/transfers/' + pending.body.transaction.reference;
  assert.equal((await auth(api.get(url))).body.transaction.status, 'SUCCESS');
  await auth(api.get(url)).expect(200);
  assert.equal(lookup.mock.callCount(), 1);
});
test('timeout without provider reference stays pending for review', async (t) => {
  t.mock.method(demo.bank, 'initiateTransfer', async () => {
    throw Error('timeout');
  });
  const pending = await send().expect(202);
  const status = await auth(api.get('/api/transfers/' + pending.body.transaction.reference));
  assert.match(status.body.transaction.failureReason, /manual review/);
});
test('decline is terminal and rate limit returns a safe error', async () => {
  const result = await send(undefined, { amount: '20000' }).expect(200);
  assert.equal(result.body.transaction.status, 'FAILED');
  for (let i = 0; i < 9; i++) await send(undefined, { amount: 0 }).expect(400);
  await send().expect(429);
});
test('logout revokes previous tokens', async () => {
  await auth(api.post('/api/auth/logout'), c).expect(204);
  await auth(api.get('/api/auth/me'), c).expect(401);
});
test('a conflicting provider receipt stays pending', async (t) => {
  t.mock.method(demo.bank, 'initiateTransfer', async () => ({
    status: 'SUCCESS',
    amount: '10.00',
    transactionId: 'other',
  }));
  const response = await send().expect(202);
  assert.equal(response.body.transaction.status, 'PENDING');
});
test('an unknown account opening result cannot cause a second provider request', async (t) => {
  const user = await register({ ...profile, email: 'opening@example.com', phone: '08000000019' });
  await auth(api.post('/api/onboarding/bvn'), user).send({}).expect(201);
  const open = t.mock.method(demo.bank, 'createAccount', async () => {
    throw Error('timeout');
  });
  for (let i = 0; i < 2; i++) await auth(api.post('/api/accounts'), user).expect(409);
  assert.equal(open.mock.callCount(), 1);
});
