import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { openDatabase, transaction } from './database';
import { TicketService } from './service';

if (process.env.NODE_ENV === 'production')
  throw new Error('The sample-data seed is for local development only.');
const db = openDatabase(process.env.DATABASE_PATH || './data/encore.db');
const service = new TicketService(db);
const demoPassword = 'EncoreDemo2026!';
const demoHash = await bcrypt.hash(demoPassword, 10);
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
if (adminPassword && (adminPassword.length < 10 || Buffer.byteLength(adminPassword) > 72))
  throw new Error('SEED_ADMIN_PASSWORD must be 10–72 UTF-8 bytes.');
const adminHash = adminPassword ? await bcrypt.hash(adminPassword, 10) : null;
const samples = [
  {
    code: 'DEMO-ARIJIT',
    name: 'Demo: Arijit Singh concert',
    venue: 'Demo Arena, Mumbai',
    category: 'concert' as const,
    ticketPrice: 1999,
    seatsAvailable: 150,
    days: 30,
    hour: 20,
  },
  {
    code: 'DEMO-SHREYA',
    name: 'Demo: Shreya Ghoshal concert',
    venue: 'Demo Arena, Bengaluru',
    category: 'concert' as const,
    ticketPrice: 1799,
    seatsAvailable: 120,
    days: 40,
    hour: 19,
  },
  {
    code: 'DEMO-DILJIT',
    name: 'Demo: Diljit Dosanjh concert',
    venue: 'Demo Arena, New Delhi',
    category: 'concert' as const,
    ticketPrice: 2499,
    seatsAvailable: 200,
    days: 50,
    hour: 19,
  },
  {
    code: 'EN-JAZZ',
    name: 'Jazz under the stars',
    venue: 'The Piano Man, New Delhi',
    category: 'concert' as const,
    ticketPrice: 1499,
    seatsAvailable: 42,
    days: 3,
    hour: 19,
  },
  {
    code: 'EN-ARIJIT',
    name: 'Arijit Singh — live in concert',
    venue: 'Jio World Garden, Mumbai',
    category: 'concert' as const,
    ticketPrice: 1999,
    seatsAvailable: 150,
    days: 6,
    hour: 20,
  },
  {
    code: 'EN-DESIGN',
    name: 'The Design Assembly',
    venue: 'Bangalore International Centre, Bengaluru',
    category: 'conference' as const,
    ticketPrice: 2499,
    seatsAvailable: 120,
    days: 5,
    hour: 10,
  },
  {
    code: 'EN-THEATRE',
    name: 'A midsummer night’s dream',
    venue: 'Prithvi Theatre, Mumbai',
    category: 'theatre' as const,
    ticketPrice: 799,
    seatsAvailable: 18,
    days: 7,
    hour: 18,
  },
  {
    code: 'EN-INDIE',
    name: 'Indie in the park',
    venue: 'Phoenix Citadel, Indore',
    category: 'concert' as const,
    ticketPrice: 999,
    seatsAvailable: 85,
    days: 9,
    hour: 17,
  },
  {
    code: 'EN-COURT',
    name: 'Courtside: the city finals',
    venue: 'Indira Gandhi Arena, New Delhi',
    category: 'sports' as const,
    ticketPrice: 599,
    seatsAvailable: 200,
    days: 12,
    hour: 16,
  },
  {
    code: 'EN-STORIES',
    name: 'Stories after sundown',
    venue: 'Ravindra Natya Grah, Indore',
    category: 'theatre' as const,
    ticketPrice: 499,
    seatsAvailable: 0,
    days: 14,
    hour: 19,
  },
  {
    code: 'EN-BUILD',
    name: 'Build something that matters',
    venue: 'T-Hub, Hyderabad',
    category: 'conference' as const,
    ticketPrice: 0,
    seatsAvailable: 60,
    days: 18,
    hour: 9,
  },
  {
    code: 'EN-ACOUSTIC',
    name: 'The acoustic living room',
    venue: 'antiSOCIAL, Mumbai',
    category: 'concert' as const,
    ticketPrice: 1299,
    seatsAvailable: 24,
    days: 21,
    hour: 20,
  },
];
try {
  transaction(db, () => {
    db.prepare(
      'INSERT OR IGNORE INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)',
    ).run(randomUUID(), 'Alex', 'hello@encore.local', demoHash);
    if (adminHash)
      db.prepare(
        "INSERT OR IGNORE INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'admin')",
      ).run(
        randomUUID(),
        'Encore Admin',
        process.env.SEED_ADMIN_EMAIL || 'admin@encore.local',
        adminHash,
      );
    for (const { days, hour, ...sample } of samples) {
      if (db.prepare('SELECT id FROM events WHERE code = ?').get(sample.code)) continue;
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + days);
      // Build an IST wall-clock time (UTC+05:30), then store the UTC instant.
      const localIso = `${date.toISOString().slice(0, 10)}T${String(hour).padStart(2, '0')}:00:00+05:30`;
      service.createEvent({ ...sample, dateTime: new Date(localIso).toISOString() });
    }
  });
  console.log('Sample events ready. Existing records were left unchanged.');
  console.log(`Demo user: hello@encore.local / ${demoPassword}`);
  console.log(
    adminHash
      ? 'Admin seeded using SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (existing accounts unchanged).'
      : 'No admin created. Set SEED_ADMIN_PASSWORD and run npm run seed to create one.',
  );
} finally {
  db.close();
}
