const { sandbox } = require('./sandbox');
async function run() {
  const { app, close } = await sandbox(process.env.DEMO_ORIGIN);
  const server = app.listen(Number(process.env.DEMO_PORT || 5000), '127.0.0.1', () =>
    console.log('Local sandbox ready. Test recipient 9999999999. Data disappears on exit.'),
  );
  const stop = () => server.close(close);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
run();
