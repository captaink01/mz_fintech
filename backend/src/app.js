const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { randomUUID } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');
const mongoose = require('mongoose');
const ApiError = require('./utils/ApiError');
const errorHandler = require('./middleware/errorHandler');
const auth = require('./routes/authRoutes');
const onboarding = require('./routes/onboardingRoutes');
const accounts = require('./routes/accountRoutes');
const transfers = require('./routes/transactionRoutes');

function limit(max) {
  return rateLimit({
    windowMs: 60_000,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new ApiError(429, 'Too many requests. Try again in one minute.', 'RATE_LIMITED')),
  });
}
module.exports = function createApp(config, provider) {
  const app = express();
  app.locals.provider = provider;
  app.locals.secret = config.JWT_SECRET;
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(helmet(), cors({ origin: config.CLIENT_URL }));
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.set({ 'X-Request-Id': req.id, 'Cache-Control': 'no-store' });
    next();
  });
  app.use(express.json({ limit: '12kb' }));
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.get(['/ready', '/keepalive'], async (req, res) => {
    try {
      await mongoose.connection.db.admin().ping();
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.post(['/api/auth/register', '/api/auth/login'], limit(12));
  app.post('/api/transfers', limit(10));
  app.use('/api/auth', auth);
  app.use('/api/onboarding', limit(12), onboarding);
  app.use('/api/accounts', limit(60), accounts);
  app.use('/api/transfers', limit(90), transfers);
  app.use((req, res, next) => next(new ApiError(404, 'Route not found', 'NOT_FOUND')));
  app.use(errorHandler);
  return app;
};
