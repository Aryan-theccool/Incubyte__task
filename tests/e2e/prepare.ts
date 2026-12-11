import { rmSync } from 'node:fs';
// Only the dedicated E2E database is disposable. Never reset the development DB.
if (process.env.DATABASE_PATH !== './data/e2e.db')
  throw new Error('Refusing to reset a non-E2E database.');
for (const suffix of ['', '-wal', '-shm']) rmSync(`./data/e2e.db${suffix}`, { force: true });
