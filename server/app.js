require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const env = require('./config/env');
const { ensureDB, getDbState } = require('./config/db');
const routes = require('./routes');

const app = express();

const allowedOrigins = [
  ...(env.CLIENT_URL ? env.CLIENT_URL.split(',').map((url) => url.trim()) : []),
  'https://localhost',
  'capacitor://localhost',
];
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '8mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 1200, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true, db: getDbState(), service: 'pal-electrical-api', time: new Date().toISOString() }));

// Cold serverless instances: wait for the DB connection before handling API
// requests instead of letting Mongoose buffer-timeout after 10s.
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  ensureDB(30000).then((ok) => (ok ? next() : res.status(503).json({ error: 'Database connecting, please retry' })));
});

app.use('/api', routes);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found' }));

module.exports = app;
