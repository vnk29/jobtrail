const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const applicationRoutes = require('./routes/applicationRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');

/**
 * Builds the Express app without starting a server or connecting to the
 * database, so tests can use it with Supertest and an in-memory MongoDB.
 */
function createApp(config) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan(config.isProduction ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'degraded',
      db: connected ? 'connected' : 'disconnected',
    });
  });

  app.use('/api/auth', authRoutes(config));
  app.use('/api/applications', applicationRoutes(config));
  app.use('/api', notFound); // unknown /api/* paths get JSON 404, never the SPA

  // In production, serve the built React app from the same origin.
  if (config.isProduction && fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST, { index: false }));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
