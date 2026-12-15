const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const pinoHttp = require('pino-http');
const env = require('./config/env');
const logger = require('./config/logger');
const corsOptions = require('./config/cors');
const rejectUnsafeKeys = require('./middlewares/reject-unsafe-keys');
const { apiLimiter } = require('./middlewares/rate-limit');
const notFound = require('./middlewares/not-found');
const errorHandler = require('./middlewares/error-handler');
const routes = require('./routes');
const storage = require('./services/storage.service');

function createApp() {
  const app = express();

  app.set('trust proxy', env.TRUST_PROXY);
  app.set('query parser', 'simple');

  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '100kb' }));
  if (!env.isTest) app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/v1/health' } }));
  app.use(rejectUnsafeKeys);

  app.get('/', (req, res) => res.json({ success: true, data: { name: 'embroidery-jobs-api', docs: '/api/v1/docs/openapi.yaml' } }));
  if (storage.driverName === 'local') {
    app.use(
      '/files',
      (req, res, next) => {
        res.set('Cross-Origin-Resource-Policy', 'cross-origin');
        res.set('X-Content-Type-Options', 'nosniff');
        next();
      },
      express.static(storage.localRoot, { index: false, dotfiles: 'deny', maxAge: '7d' }),
    );
  }
  app.use('/api/v1', apiLimiter, routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
