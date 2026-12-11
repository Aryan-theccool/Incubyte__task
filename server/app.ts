import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import type { Database } from './database';
import { HttpError, TicketService, userView } from './service';
import {
  registrationSchema,
  loginSchema,
  eventSchema,
  updateEventSchema,
  searchSchema,
  bookingSchema,
  seatsSchema,
} from './validation';

interface AppOptions {
  db: Database;
  jwtSecret: string;
  rateLimit?: boolean;
}
export function createApp({ db, jwtSecret, rateLimit: enableRateLimit = true }: AppOptions) {
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters.');
  const app = express();
  const tickets = new TicketService(db);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { 'img-src': ["'self'", 'data:'], 'style-src': ["'self'", "'unsafe-inline'"] },
      },
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  if (enableRateLimit)
    app.use(
      '/api/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 40,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: { error: 'Too many attempts. Please try again in 15 minutes.' },
      }),
    );
  const authenticate: RequestHandler = (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return next(new HttpError(401, 'Please sign in to continue.'));
    try {
      const payload = jwt.verify(token, jwtSecret, {
        algorithms: ['HS256'],
        issuer: 'encore',
        audience: 'encore-web',
      });
      if (typeof payload === 'string' || !payload.sub) throw new Error('Invalid token');
      const row = db
        .prepare('SELECT id, name, email, role FROM users WHERE id = ?')
        .get(payload.sub);
      if (!row) throw new Error('User not found');
      res.locals.user = userView(row);
      next();
    } catch {
      next(new HttpError(401, 'Your session has expired. Please sign in again.'));
    }
  };
  const adminOnly: RequestHandler = (_req, res, next) => {
    if (res.locals.user.role !== 'admin')
      return next(new HttpError(403, 'Administrator access is required.'));
    next();
  };
  const session = (user: ReturnType<typeof userView>) => ({
    user,
    token: jwt.sign({}, jwtSecret, {
      subject: user.id,
      expiresIn: '8h',
      algorithm: 'HS256',
      issuer: 'encore',
      audience: 'encore-web',
    }),
  });

  app.get('/api/health', (_req, res) => {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });
  app.post('/api/auth/register', async (req, res) => {
    const input = registrationSchema.parse(req.body);
    // bcrypt truncates at 72 bytes, not 72 Unicode characters.
    if (Buffer.byteLength(input.password) > 72)
      throw new HttpError(400, 'Password must be at most 72 UTF-8 bytes.');
    const passwordHash = await bcrypt.hash(input.password, 10);
    const id = randomUUID();
    db.prepare('INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)').run(
      id,
      input.name,
      input.email,
      passwordHash,
    );
    res.status(201).json(session({ id, name: input.name, email: input.email, role: 'user' }));
  });
  const dummyHash = bcrypt.hashSync('not-a-real-password', 10);
  app.post('/api/auth/login', async (req, res) => {
    const input = loginSchema.parse(req.body);
    // Reject rather than let bcrypt silently ignore bytes after the 72-byte limit.
    if (Buffer.byteLength(input.password) > 72)
      throw new HttpError(400, 'Password must be at most 72 UTF-8 bytes.');
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(input.email);
    const matches = await bcrypt.compare(
      input.password,
      row ? String(row.password_hash) : dummyHash,
    );
    if (!row || !matches) throw new HttpError(401, 'Email or password is incorrect.');
    res.json(session(userView(row)));
  });
  app.get('/api/auth/me', authenticate, (_req, res) => {
    res.json({ user: res.locals.user });
  });
  app.use('/api/events', authenticate);
  app.get(['/api/events', '/api/events/search'], (req, res) => {
    res.json({ events: tickets.listEvents(searchSchema.parse(req.query)) });
  });
  app.post('/api/events', adminOnly, (req, res) => {
    res.status(201).json({ event: tickets.createEvent(eventSchema.parse(req.body)) });
  });
  app.put('/api/events/:id', adminOnly, (req, res) => {
    res.json({ event: tickets.updateEvent(req.params.id, updateEventSchema.parse(req.body)) });
  });
  app.delete('/api/events/:id', adminOnly, (req, res) => {
    tickets.deleteEvent(req.params.id);
    res.sendStatus(204);
  });
  app.post('/api/events/:id/add-seats', adminOnly, (req, res) => {
    res.json({ event: tickets.addSeats(req.params.id, seatsSchema.parse(req.body).seats) });
  });
  app.post('/api/events/:id/book', (req, res) => {
    res.status(201).json({
      booking: tickets.book(
        req.params.id,
        res.locals.user.id,
        bookingSchema.parse(req.body).tickets,
      ),
    });
  });
  app.get('/api/bookings/me', authenticate, (_req, res) => {
    res.json({ bookings: tickets.bookingsFor(res.locals.user.id) });
  });
  app.post('/api/bookings/:id/cancel', authenticate, (req, res) => {
    res.json({ booking: tickets.cancel(req.params.id, res.locals.user.id) });
  });
  app.use('/api', (_req, _res, next) => {
    next(new HttpError(404, 'API endpoint not found.'));
  });

  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(400).json({
        error: error.issues
          .map((issue) => `${issue.path.join('.') || 'Request'}: ${issue.message}`)
          .join('; '),
      });
      return;
    }
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (
      error?.code === 'ERR_SQLITE_ERROR' &&
      String(error.message).includes('UNIQUE constraint failed')
    ) {
      res.status(409).json({
        error: String(error.message).includes('events.code')
          ? 'An event with this code already exists.'
          : 'An account with this email already exists.',
      });
      return;
    }
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Request body must be valid JSON.' });
      return;
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body is too large.' });
      return;
    }
    console.error(error);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  };
  app.use(errors);
  return app;
}
