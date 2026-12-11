import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { openDatabase, transaction } from '../server/database';
import { TicketService } from '../server/service';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../server/app';

const db = openDatabase(':memory:');
const service = new TicketService(db);
const secret = 'transaction-test-secret-at-least-32-characters';
const app = createApp({ db, jwtSecret: secret, rateLimit: false });
afterAll(() => db.close());
afterEach(() => {
  db.exec(
    'DROP TRIGGER IF EXISTS fail_booking; DROP TRIGGER IF EXISTS fail_return; DELETE FROM bookings; DELETE FROM events; DELETE FROM users;',
  );
});
function fixture() {
  db.prepare('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
    'user',
    'User',
    'test@example.com',
    'not-used-in-this-test',
  );
  return service.createEvent({
    code: 'TX-01',
    name: 'Transaction test',
    venue: 'Indore',
    category: 'concert',
    dateTime: new Date(Date.now() + 86400000).toISOString(),
    ticketPrice: 9.99,
    seatsAvailable: 5,
  });
}
describe('transaction rollback', () => {
  it('rolls back the seat deduction if saving a booking fails', () => {
    const event = fixture();
    db.exec(
      "CREATE TRIGGER fail_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT, 'simulated failure'); END;",
    );
    expect(() => service.book(event.id, 'user', 2)).toThrow('simulated failure');
    expect(service.listEvents()[0].seatsAvailable).toBe(5);
    expect(service.bookingsFor('user')).toEqual([]);
  });
  it('rolls back cancellation status if returning seats fails', () => {
    const event = fixture();
    const booking = service.book(event.id, 'user', 2);
    db.exec(
      "CREATE TRIGGER fail_return BEFORE UPDATE ON events BEGIN SELECT RAISE(ABORT, 'simulated failure'); END;",
    );
    expect(() => service.cancel(booking.id, 'user')).toThrow('simulated failure');
    expect(service.bookingsFor('user')[0].status).toBe('confirmed');
    expect(service.listEvents()[0].seatsAvailable).toBe(3);
  });
  it('releases the transaction after a failure so another write can succeed', () => {
    expect(() =>
      transaction(db, () => {
        throw new Error('stop');
      }),
    ).toThrow('stop');
    expect(() => transaction(db, () => fixture())).not.toThrow();
  });
});
describe('token and role checks', () => {
  it('rejects expired tokens', async () => {
    fixture();
    const token = jwt.sign({}, secret, {
      subject: 'user',
      issuer: 'encore',
      audience: 'encore-web',
      expiresIn: -1,
    });
    expect((await request(app).get('/api/events').auth(token, { type: 'bearer' })).status).toBe(
      401,
    );
  });
  it('rejects tokens issued for another audience', async () => {
    fixture();
    const token = jwt.sign({}, secret, {
      subject: 'user',
      issuer: 'encore',
      audience: 'someone-else',
    });
    expect((await request(app).get('/api/events').auth(token, { type: 'bearer' })).status).toBe(
      401,
    );
  });
  it('rejects deleted users even if their token has not expired', async () => {
    fixture();
    const token = jwt.sign({}, secret, {
      subject: 'user',
      issuer: 'encore',
      audience: 'encore-web',
    });
    db.prepare('DELETE FROM users WHERE id = ?').run('user');
    expect((await request(app).get('/api/events').auth(token, { type: 'bearer' })).status).toBe(
      401,
    );
  });
  it('uses the current database role rather than a role claim', async () => {
    const event = fixture();
    const token = jwt.sign({ role: 'admin' }, secret, {
      subject: 'user',
      issuer: 'encore',
      audience: 'encore-web',
    });
    expect(
      (await request(app).delete(`/api/events/${event.id}`).auth(token, { type: 'bearer' })).status,
    ).toBe(403);
  });
  it('refuses an insecure JWT secret', () => {
    expect(() => createApp({ db, jwtSecret: 'short' })).toThrow('JWT_SECRET');
  });
});
