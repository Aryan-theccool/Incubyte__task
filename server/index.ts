import 'dotenv/config';
import express from 'express';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createApp } from './app';
import { openDatabase } from './database';

const production = process.env.NODE_ENV === 'production';
if (production && !process.env.JWT_SECRET)
  throw new Error('Set JWT_SECRET before starting in production.');
const jwtSecret = process.env.JWT_SECRET || randomBytes(48).toString('hex');
if (!process.env.JWT_SECRET)
  console.warn(
    'Development JWT key is temporary; sessions expire when the API restarts. Set JWT_SECRET in .env for stable sessions.',
  );
const db = openDatabase(process.env.DATABASE_PATH || './data/encore.db');
const app = createApp({ db, jwtSecret });
const dist = resolve('dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(resolve(dist, 'index.html'));
  });
}
const server = app.listen(Number(process.env.PORT || 3001), '0.0.0.0', () =>
  console.log(`Encore API listening on port ${process.env.PORT || 3001}`),
);
function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
