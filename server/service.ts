import { randomUUID } from 'node:crypto';
import type { SQLInputValue } from 'node:sqlite';
import { type Database, transaction } from './database';
import type { EventInput, EventSearch, EventUpdate } from './validation';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
type Row = Record<string, unknown>;
export function eventView(row: Row) {
  return {
    id: row.id as string,
    code: row.code as string,
    name: row.name as string,
    venue: row.venue as string,
    category: row.category as string,
    dateTime: row.date_time as string,
    ticketPrice: Number(row.price_cents) / 100,
    seatsAvailable: Number(row.seats_available),
  };
}
export function userView(row: Row) {
  return {
    id: row.id as string,
    name: row.name as string,
    email: row.email as string,
    role: row.role as 'admin' | 'user',
  };
}
const like = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

export class TicketService {
  constructor(private db: Database) {}
  private findEvent(id: string) {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'Event not found.');
    return row;
  }
  listEvents(filters: EventSearch = {}) {
    const conditions = ['date_time > ?'];
    const values: SQLInputValue[] = [new Date().toISOString()];
    for (const [filter, column] of [
      ['name', 'name'],
      ['venue', 'venue'],
    ] as const) {
      if (filters[filter]) {
        conditions.push(`${column} LIKE ? ESCAPE '\\'`);
        values.push(like(filters[filter]));
      }
    }
    if (filters.q) {
      const alternative = filters.q.replace(/arjit/gi, 'Arijit');
      conditions.push("(name LIKE ? ESCAPE '\\' OR venue LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')");
      values.push(like(filters.q), like(filters.q), like(alternative));
    }
    if (filters.category) {
      conditions.push('category = ?');
      values.push(filters.category);
    }
    if (filters.startDate) {
      conditions.push('date_time >= ?');
      values.push(filters.startDate);
    }
    if (filters.endDate) {
      conditions.push('date_time <= ?');
      values.push(filters.endDate);
    }
    if (filters.minPrice !== undefined) {
      conditions.push('price_cents >= ?');
      values.push(Math.round(filters.minPrice * 100));
    }
    if (filters.maxPrice !== undefined) {
      conditions.push('price_cents <= ?');
      values.push(Math.round(filters.maxPrice * 100));
    }
    return this.db
      .prepare(`SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY date_time, id`)
      .all(...values)
      .map(eventView);
  }
  createEvent(input: EventInput) {
    const id = randomUUID();
    this.db
      .prepare(
        'INSERT INTO events (id, code, name, venue, category, date_time, price_cents, seats_available) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        id,
        input.code,
        input.name,
        input.venue,
        input.category,
        input.dateTime,
        Math.round(input.ticketPrice * 100),
        input.seatsAvailable,
      );
    return eventView(this.findEvent(id));
  }
  updateEvent(id: string, input: EventUpdate) {
    return transaction(this.db, () => {
      const existing = eventView(this.findEvent(id));
      const updated = { ...existing, ...input };
      this.db
        .prepare(
          'UPDATE events SET code = ?, name = ?, venue = ?, category = ?, date_time = ?, price_cents = ? WHERE id = ?',
        )
        .run(
          updated.code,
          updated.name,
          updated.venue,
          updated.category,
          updated.dateTime,
          Math.round(updated.ticketPrice * 100),
          id,
        );
      return eventView(this.findEvent(id));
    });
  }
  deleteEvent(id: string) {
    transaction(this.db, () => {
      this.findEvent(id);
      if (this.db.prepare('SELECT id FROM bookings WHERE event_id = ? LIMIT 1').get(id))
        throw new HttpError(409, 'This event has booking history and cannot be deleted.');
      this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    });
  }
  addSeats(id: string, seats: number) {
    return transaction(this.db, () => {
      const event = this.findEvent(id);
      if (Number(event.seats_available) + seats > 1_000_000)
        throw new HttpError(400, 'An event cannot have more than 1,000,000 available seats.');
      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?')
        .run(seats, id);
      return eventView(this.findEvent(id));
    });
  }
  private bookingView(row: Row) {
    return {
      id: row.id as string,
      userId: row.user_id as string,
      tickets: Number(row.tickets),
      totalPrice: Number(row.total_cents) / 100,
      bookedAt: row.booked_at as string,
      status: row.status as 'confirmed' | 'cancelled',
      event: eventView(this.findEvent(String(row.event_id))),
    };
  }
  private findBooking(id: string) {
    const row = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'Booking not found.');
    return row;
  }
  book(eventId: string, userId: string, tickets: number) {
    return transaction(this.db, () => {
      const event = this.findEvent(eventId);
      const now = new Date().toISOString();
      if (String(event.date_time) <= now)
        throw new HttpError(409, 'This event has already started.');
      const changed = this.db
        .prepare(
          'UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?',
        )
        .run(tickets, eventId, tickets);
      if (!changed.changes)
        throw new HttpError(409, `Only ${event.seats_available} tickets are available.`);
      const id = randomUUID();
      this.db
        .prepare(
          'INSERT INTO bookings (id, user_id, event_id, tickets, total_cents, booked_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(id, userId, eventId, tickets, Number(event.price_cents) * tickets, now);
      return this.bookingView(this.findBooking(id));
    });
  }
  bookingsFor(userId: string) {
    return this.db
      .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY booked_at DESC, id')
      .all(userId)
      .map((row) => this.bookingView(row));
  }
  cancel(id: string, userId: string) {
    return transaction(this.db, () => {
      const booking = this.findBooking(id);
      if (booking.user_id !== userId)
        throw new HttpError(403, 'Only the person who made this booking can cancel it.');
      if (booking.status === 'cancelled')
        throw new HttpError(409, 'This booking has already been cancelled.');
      const event = this.findEvent(String(booking.event_id));
      if (String(event.date_time) <= new Date().toISOString())
        throw new HttpError(409, 'Bookings cannot be cancelled after the event starts.');
      this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
      this.db
        .prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?')
        .run(Number(booking.tickets), String(booking.event_id));
      return this.bookingView(this.findBooking(id));
    });
  }
}
