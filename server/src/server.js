require('dotenv').config();
const mongoose = require('mongoose');
const createApp = require('./app');
const connectDB = require('./config/db');
const loadConfig = require('./config/env');

async function start() {
  let config;
  try {
    config = loadConfig();
    await connectDB(config.mongoUri);
  } catch (err) {
    console.error(`Startup failed: ${err.message}`);
    process.exit(1);
  }

  const server = createApp(config).listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`);
  });

  server.on('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Port ${config.port} is already in use.` : err);
    process.exit(1);
  });

  // Close the HTTP server and DB connection cleanly on Ctrl+C / container stop.
  const shutdown = () => {
    server.close(async () => {
      await mongoose.connection.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
