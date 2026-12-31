require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const { readConfig } = require('./config/env');
const connectDB = require('./config/db');

async function start() {
  const config = readConfig(process.env);
  const createApp = require('./app');
  const app = createApp(config, require('./clients/nibssClient'));
  await connectDB(config.MONGO_URI);
  const server = app.listen(config.PORT, () => console.log('API listening on port', config.PORT));
  function shutdown() {
    server.close(async () => {
      await mongoose.disconnect();
    });
    setTimeout(() => process.exit(1), 30000).unref();
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}
start().catch((err) => {
  console.error(
    err.message.startsWith('Check configuration keys')
      ? err.message
      : 'API startup failed. Check database connectivity and indexes.',
  );
  process.exit(1);
});
