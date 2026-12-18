require('dotenv').config();
const mongoose = require('mongoose');
const createApp = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  const server = createApp().listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`);
  });

  // Close the HTTP server and DB connection cleanly on Ctrl+C / container stop.
  const shutdown = async () => {
    server.close();
    await mongoose.connection.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
