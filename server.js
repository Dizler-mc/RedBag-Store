require('dotenv').config();

const path = require('path');
const express = require('express');

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const db = require('./database/db');
const authRouter = require('./routes/auth');
const softwareRouter = require('./routes/software');
const feedbackRouter = require('./routes/feedback');

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/admin', express.static(path.join(__dirname, 'admin')));
app.use('/uploads/screenshots', express.static(path.join(__dirname, 'uploads', 'screenshots'), {
  dotfiles: 'deny',
  index: false
}));

app.get('/api/health', (req, res) => {
  db.testConnection()
    .then(databaseConnected => {
      res.json({
        status: 'ok',
        service: 'Red|Bag Software Store',
        database: databaseConnected ? 'connected' : 'not_configured',
        timestamp: new Date().toISOString()
      });
    })
    .catch(() => {
      res.status(503).json({
        status: 'degraded',
        service: 'Red|Bag Software Store',
        database: 'unavailable',
        timestamp: new Date().toISOString()
      });
    });
});
app.use('/api/auth', authRouter);
app.use('/api/software', softwareRouter);
app.use('/api/feedback', feedbackRouter);

app.use('/api', (req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'So‘ralgan API yo‘li topilmadi.'
    }
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    error: {
      code: status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR',
      message: status >= 500 ? 'Ichki server xatosi.' : err.message
    }
  });
});

async function start() {
  if (process.env.DATABASE_URL) {
    try {
      await db.initialize();
      console.log('PostgreSQL schema initialized.');
    } catch (error) {
      console.error(`PostgreSQL initialization warning: ${error.message}`);
    }
  } else {
    console.log('DATABASE_URL sozlanmagan; PostgreSQL terminal holati.');
  }

  await new Promise((resolve, reject) => {
    const httpServer = app.listen(PORT, () => {
      console.log(`Red|Bag Software Store: http://localhost:${PORT}`);
      resolve(httpServer);
    });
    httpServer.on('error', reject);
  });
}

if (require.main === module) {
  start();
}

module.exports = { app, start };