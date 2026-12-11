import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../server/app';
import { openDatabase } from '../server/database';
import { TicketService } from '../server/service';

const db = openDatabase(':memory:');
const secret = 'hardening-tests-need-a-long-enough-secret';
const app = createApp({ db, jwtSecret: secret, rateLimit: false });
const service = new TicketService(db);
afterAll(() => db.close());

describe('request hardening', () => {
  it('exposes database health without credentials', async () => {
    expect((await request(app).get('/api/health')).body).toEqual({ status: 'ok' });
  });
  it('rejects passwords over the bcrypt byte limit at registration and login', async () => {
    const password = 'é'.repeat(36); // 72 bytes, only 36 characters.
    const registered = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Unicode', email: 'unicode@example.com', password });
    expect(registered.status).toBe(201);
    const tooLong = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Too long', email: 'too-long@example.com', password: password + 'x' });
    expect(tooLong.status).toBe(400);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'unicode@example.com', password: password + 'x' });
    // bcrypt would silently accept the suffix by truncating it without this check.
    expect(login.status).toBe(400);
  });
  it('rejects oversized JSON bodies', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ data: 'x'.repeat(20_000) });
    expect(response.status).toBe(413);
    expect(response.body.error).toContain('too large');
  });
  it('limits repeated authentication attempts, without limiting health checks', async () => {
    const limited = createApp({ db, jwtSecret: secret });
    for (let i = 0; i < 40; i++)
      expect((await request(limited).post('/api/auth/login').send({})).status).toBe(400);
    const response = await request(limited).post('/api/auth/login').send({});
    expect(response.status).toBe(429);
    expect(response.body.error).toContain('Too many attempts');
    expect((await request(limited).get('/api/health')).status).toBe(200);
  });
  it('redacts unexpected database errors and rolls back inventory', async () => {
    db.prepare('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
      'safe-user',
      'Safe',
      'safe@example.com',
      'unused',
    );
    const event = service.createEvent({
      code: 'SAFE',
      name: 'A safe booking',
      venue: 'Delhi',
      category: 'theatre',
      dateTime: new Date(Date.now() + 86400000).toISOString(),
      ticketPrice: 100,
      seatsAvailable: 2,
    });
    db.exec(
      "CREATE TRIGGER fail_insert BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT, 'private_database_detail'); END;",
    );
    const token = jwt.sign({}, secret, {
      subject: 'safe-user',
      audience: 'encore-web',
      issuer: 'encore',
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .auth(token, { type: 'bearer' })
        .send({ tickets: 1 });
      expect(response.status).toBe(500);
      expect(JSON.stringify(response.body)).not.toContain('private_database_detail');
      expect(service.listEvents()[0].seatsAvailable).toBe(2);
    } finally {
      log.mockRestore();
      db.exec('DROP TRIGGER fail_insert');
    }
  });
  it('searches both name and venue through q and rejects inventory overflow', () => {
    const event = service.listEvents()[0];
    expect(service.listEvents({ q: 'DELHI' })).toHaveLength(1);
    expect(service.listEvents({ q: 'safe' })).toHaveLength(1);
    expect(() => service.addSeats(event.id, 1_000_000)).toThrow('1,000,000');
    expect(service.listEvents()[0].seatsAvailable).toBe(2);
  });
});
