import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/app';
import { openDatabase } from '../server/database';

let db: ReturnType<typeof openDatabase>;
let app: ReturnType<typeof createApp>;
let directory: string;
let token: string;
let adminToken: string;
let otherToken: string;
const future = () => new Date(Date.now() + 86_400_000 * 10).toISOString();
const eventInput = () => ({
  code: 'MUSIC-001',
  name: 'A night of jazz',
  venue: 'The Piano Man, Delhi',
  category: 'concert',
  dateTime: future(),
  ticketPrice: 1250.5,
  seatsAvailable: 10,
});
const auth = (value = token) => ({ Authorization: `Bearer ${value}` });
async function createEvent(overrides = {}) {
  const response = await request(app)
    .post('/api/events')
    .set(auth(adminToken))
    .send({ ...eventInput(), ...overrides });
  expect(response.status).toBe(201);
  return response.body.event;
}

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'encore-test-'));
  db = openDatabase(join(directory, 'test.db'));
  app = createApp({
    db,
    jwtSecret: 'a-test-secret-that-is-long-enough-for-testing',
    rateLimit: false,
  });
  for (const [name, email] of [
    ['Aryan', 'aryan@example.com'],
    ['Admin', 'admin@example.com'],
    ['Other', 'other@example.com'],
  ]) {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name, email, password: 'StrongPassword123!' });
    expect(response.status).toBe(201);
    if (name === 'Aryan') token = response.body.token;
    if (name === 'Other') otherToken = response.body.token;
  }
  db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run('admin@example.com');
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@example.com', password: 'StrongPassword123!' });
  adminToken = login.body.token;
});
afterEach(() => {
  db?.close();
  if (directory) rmSync(directory, { recursive: true, force: true });
});

describe('authentication and authorisation', () => {
  it('registers a user, normalises email and never returns the password hash', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'New user',
      email: 'NEW@example.com',
      password: 'Password123!',
      role: 'admin',
    });
    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ email: 'new@example.com', role: 'user' });
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(
      db.prepare('SELECT password_hash FROM users WHERE email = ?').get('new@example.com')
        ?.password_hash,
    ).not.toBe('Password123!');
  });
  it('rejects duplicate email irrespective of case', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Duplicate', email: 'ARYAN@example.com', password: 'Password123!' });
    expect(response.status).toBe(409);
  });
  it.each([
    { email: 'invalid', password: 'short' },
    { email: 'valid@example.com', password: 'short' },
  ])('validates credentials: %j', async (credentials) => {
    expect(
      (
        await request(app)
          .post('/api/auth/register')
          .send({ name: 'User', ...credentials })
      ).status,
    ).toBe(400);
  });
  it('logs in and retrieves the current user', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ARYAN@example.com', password: 'StrongPassword123!' });
    expect(login.status).toBe(200);
    expect(
      (await request(app).get('/api/auth/me').set(auth(login.body.token))).body.user.name,
    ).toBe('Aryan');
  });
  it('uses the same error for a wrong password and an unknown email', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aryan@example.com', password: 'wrong' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong' });
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
  });
  it('protects reads and rejects tampered tokens', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events').set(auth('fake-token'))).status).toBe(401);
  });
  it('does not let regular users create, update, delete or add seats', async () => {
    const event = await createEvent();
    expect((await request(app).post('/api/events').set(auth()).send(eventInput())).status).toBe(
      403,
    );
    expect(
      (await request(app).put(`/api/events/${event.id}`).set(auth()).send({ name: 'Changed' }))
        .status,
    ).toBe(403);
    expect((await request(app).delete(`/api/events/${event.id}`).set(auth())).status).toBe(403);
    expect(
      (await request(app).post(`/api/events/${event.id}/add-seats`).set(auth()).send({ seats: 4 }))
        .status,
    ).toBe(403);
  });
});

describe('event management and search', () => {
  it('creates events with unique IDs and rejects duplicate codes on create and update', async () => {
    const first = await createEvent();
    const second = await createEvent({ code: 'OTHER' });
    expect(first.id).not.toBe(second.id);
    expect(
      (await request(app).post('/api/events').set(auth(adminToken)).send(eventInput())).status,
    ).toBe(409);
    expect(
      (
        await request(app)
          .put(`/api/events/${second.id}`)
          .set(auth(adminToken))
          .send({ code: first.code })
      ).status,
    ).toBe(409);
  });
  it.each([
    { ticketPrice: -1 },
    { seatsAvailable: 1.5 },
    { dateTime: 'tomorrow' },
    { category: 'unknown' },
    { name: '' },
    { ticketPrice: 1.123 },
  ])('rejects invalid event data: %j', async (invalid) => {
    expect(
      (
        await request(app)
          .post('/api/events')
          .set(auth(adminToken))
          .send({ ...eventInput(), ...invalid })
      ).status,
    ).toBe(400);
  });
  it('lists only upcoming events in date order', async () => {
    await createEvent({ code: 'PAST', dateTime: '2020-01-01T12:00:00Z' });
    const event = await createEvent();
    const result = await request(app).get('/api/events').set(auth());
    expect(result.body.events.map((e: { id: string }) => e.id)).toEqual([event.id]);
  });
  it('combines case-insensitive text, category, date and inclusive price filters', async () => {
    await createEvent();
    await createEvent({ code: 'SPORT', name: 'Football', category: 'sports', ticketPrice: 100 });
    const response = await request(app)
      .get('/api/events/search')
      .set(auth())
      .query({
        name: 'JAZZ',
        venue: 'delhi',
        category: 'concert',
        minPrice: 1250.5,
        maxPrice: 1250.5,
        startDate: new Date().toISOString(),
        endDate: new Date(Date.now() + 20 * 86_400_000).toISOString(),
      });
    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe('A night of jazz');
  });
  it('treats SQL and LIKE metacharacters as search text, not commands or wildcards', async () => {
    await createEvent();
    for (const name of ["' OR 1=1 --", '%', '_']) {
      expect(
        (await request(app).get('/api/events/search').set(auth()).query({ name })).body.events,
      ).toEqual([]);
    }
  });
  it.each([
    { minPrice: 'no' },
    { minPrice: -1 },
    { startDate: 'bad' },
    { minPrice: 200, maxPrice: 100 },
    { startDate: '2030-01-02', endDate: '2030-01-01' },
  ])('rejects invalid filters: %j', async (query) => {
    expect((await request(app).get('/api/events/search').set(auth()).query(query)).status).toBe(
      400,
    );
  });
  it('updates details and adds whole positive seats', async () => {
    const event = await createEvent();
    const updated = await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ name: 'Jazz after dark', ticketPrice: 1500 });
    expect(updated.body.event.name).toBe('Jazz after dark');
    const added = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set(auth(adminToken))
      .send({ seats: 50 });
    expect(added.body.event.seatsAvailable).toBe(60);
    for (const seats of [0, -1, 1.5, '5'])
      expect(
        (
          await request(app)
            .post(`/api/events/${event.id}/add-seats`)
            .set(auth(adminToken))
            .send({ seats })
        ).status,
      ).toBe(400);
  });
  it('does not permit bypassing seat adjustments through an update', async () => {
    const event = await createEvent();
    expect(
      (
        await request(app)
          .put(`/api/events/${event.id}`)
          .set(auth(adminToken))
          .send({ seatsAvailable: 500 })
      ).status,
    ).toBe(400);
  });
  it('deletes an unbooked event, and preserves events referenced by bookings', async () => {
    const event = await createEvent();
    await request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 1 });
    expect(
      (await request(app).delete(`/api/events/${event.id}`).set(auth(adminToken))).status,
    ).toBe(409);
    const empty = await createEvent({ code: 'EMPTY' });
    expect(
      (await request(app).delete(`/api/events/${empty.id}`).set(auth(adminToken))).status,
    ).toBe(204);
  });
});

describe('booking invariants', () => {
  it('records a booking with its user, timestamp, price snapshot and status, and persists on disk', async () => {
    const event = await createEvent();
    const response = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set(auth())
      .send({ tickets: 2 });
    expect(response.status).toBe(201);
    expect(response.body.booking).toMatchObject({
      tickets: 2,
      totalPrice: 2501,
      status: 'confirmed',
      event: { id: event.id },
    });
    expect(Date.parse(response.body.booking.bookedAt)).not.toBeNaN();
    await request(app)
      .put(`/api/events/${event.id}`)
      .set(auth(adminToken))
      .send({ ticketPrice: 999 });
    expect(
      (await request(app).get('/api/bookings/me').set(auth())).body.bookings[0].totalPrice,
    ).toBe(2501);
    expect((await request(app).get('/api/events').set(auth())).body.events[0].seatsAvailable).toBe(
      8,
    );
    const secondConnection = openDatabase(join(directory, 'test.db'));
    expect(secondConnection.prepare('SELECT COUNT(*) AS count FROM bookings').get()?.count).toBe(1);
    secondConnection.close();
  });
  it.each([0, -1, 1.5, '2', null, 11])(
    'rejects invalid ticket count %j without changing seats',
    async (tickets) => {
      const event = await createEvent();
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set(auth())
        .send({ tickets });
      expect([400, 409]).toContain(response.status);
      expect(
        (await request(app).get('/api/events').set(auth())).body.events[0].seatsAvailable,
      ).toBe(10);
      expect((await request(app).get('/api/bookings/me').set(auth())).body.bookings).toEqual([]);
    },
  );
  it('prevents overselling when requests compete for the last seats', async () => {
    const event = await createEvent({ seatsAvailable: 3 });
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 1 }),
      ),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect((await request(app).get('/api/events').set(auth())).body.events[0].seatsAvailable).toBe(
      0,
    );
  });
  it('rejects past events', async () => {
    const event = await createEvent({ dateTime: '2020-01-01T12:00:00Z' });
    expect(
      (await request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 1 }))
        .status,
    ).toBe(409);
  });
  it('isolates personal bookings and forbids cancellation by another user', async () => {
    const event = await createEvent();
    const booking = (
      await request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 2 })
    ).body.booking;
    expect(
      (await request(app).get('/api/bookings/me').set(auth(otherToken))).body.bookings,
    ).toEqual([]);
    expect(
      (await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth(otherToken))).status,
    ).toBe(403);
  });
  it('returns seats exactly once when cancelled', async () => {
    const event = await createEvent();
    const booking = (
      await request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 2 })
    ).body.booking;
    expect(
      (await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth())).body.booking
        .status,
    ).toBe('cancelled');
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth())).status).toBe(
      409,
    );
    expect((await request(app).get('/api/events').set(auth())).body.events[0].seatsAvailable).toBe(
      10,
    );
  });
  it('forbids cancellation once an event starts', async () => {
    const event = await createEvent();
    const booking = (
      await request(app).post(`/api/events/${event.id}/book`).set(auth()).send({ tickets: 2 })
    ).body.booking;
    db.prepare('UPDATE events SET date_time = ? WHERE id = ?').run(
      '2020-01-01T12:00:00.000Z',
      event.id,
    );
    expect((await request(app).post(`/api/bookings/${booking.id}/cancel`).set(auth())).status).toBe(
      409,
    );
  });
  it('returns clear 404 errors for missing resources', async () => {
    expect(
      (await request(app).post('/api/events/missing/book').set(auth()).send({ tickets: 1 })).status,
    ).toBe(404);
    expect((await request(app).post('/api/bookings/missing/cancel').set(auth())).status).toBe(404);
    expect((await request(app).get('/api/not-real').set(auth())).status).toBe(404);
  });
  it('rejects malformed JSON without leaking internal details', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{oops');
    expect(response.status).toBe(400);
    expect(response.body.error).toBeTruthy();
    expect(response.body.stack).toBeUndefined();
  });
});
