const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const jwt = require('jsonwebtoken');

test('adapter shares the provider token, normalizes references and never retries a write', async (t) => {
  let tokens = 0,
    writes = 0;
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/api/auth/token') {
      tokens++;
      res.end(JSON.stringify({ token: jwt.sign({}, randomBytes(32), { expiresIn: '1h' }) }));
    } else if (!req.headers.authorization) {
      res.writeHead(401).end('{}');
    } else if (req.url === '/api/transfer') {
      writes++;
      res.writeHead(401).end('{}');
    } else if (req.url === '/api/transaction/demo') {
      res.end(JSON.stringify({ reference: 'demo', status: 'SUCCESS' }));
    } else res.writeHead(404).end('{}');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  process.env.NIBSS_BASE_URL = 'http://127.0.0.1:' + server.address().port;
  process.env.NIBSS_API_KEY = 'fixture';
  process.env.NIBSS_API_SECRET = 'fixture';
  const client = require('../src/clients/nibssClient');
  const rows = await Promise.all([
    client.getTransaction({ transactionId: 'demo' }),
    client.getTransaction({ transactionId: 'demo' }),
  ]);
  assert.equal(rows[0].transactionId, 'demo');
  assert.equal(tokens, 1);
  await assert.rejects(
    client.initiateTransfer({ from: '1000000001', to: '1000000002', amount: '1.00' }),
    { statusCode: 502 },
  );
  assert.equal(writes, 1);
});
