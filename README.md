# Encore — be there.

An event ticket booking application built for the **Incubyte Event Ticket Booking System kata**. Browse live music, theatre, conferences and sports, reserve tickets, and manage your plans. Administrators have a separate event workspace.

The interface uses warm paper colours, original event-poster layouts and a small amount of concert artwork rather than a generic dashboard template. Listings are fictional; this application does **not** collect payments.

![Encore event discovery](docs/screenshots/explore-desktop.png)

## What works

- Registration and login, bcrypt password hashing, expiring JWTs and server-side role checks.
- Protected event listings and combined name, venue, category, date and price searches.
- Debounced type-ahead suggestions in the hero search, served by the same authenticated search endpoint.
- Ticket quantity selection, sold-out states and immediate booking confirmation.
- Personal booking history, including upcoming, past and cancelled bookings.
- Owner-only cancellation before the event starts, returning inventory exactly once.
- Admin creation, editing, deletion and seat releases, with unique event codes.
- File-backed SQLite persistence, atomic inventory changes and saved booking prices.
- Responsive React SPA, keyboard-accessible dialogs, loading/empty/error states and notifications.
- Automated API, transaction, component and browser tests; GitHub Actions workflow.

## Run locally

### Requirements

- **Node.js 22.13 or newer in the Node 22 LTS line** (Node 22.22.3 was used here).
- npm (the lockfile is included).
- No separate database server, API keys, Google account or payment service is needed.

Node 22 may print an experimental warning for its built-in SQLite driver. This is expected; there is no native npm database module to compile.

```bash
npm ci
cp .env.example .env
```

Edit `.env`:

1. Set `JWT_SECRET` to a random value of at least 32 characters. Generate one with:
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```
2. If you want an administrator, set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` (at least 10 characters, at most 72 UTF-8 bytes). Admin credentials are not hardcoded.
3. Keep this file private. It is ignored by Git.

```bash
npm run seed
npm run dev
```

Open **http://localhost:5173**. Vite serves the frontend and forwards `/api` to Express on port 3001. Both listen on `0.0.0.0` for the Arena preview. Browser requests are relative URLs, not calls to the browser's localhost.

You can also run the two parts in separate terminals:

```bash
npm run dev:api
npm run dev:web
```

### Demo access

The seed creates this **local-development-only, regular user**:

| Email                | Password          |
| -------------------- | ----------------- |
| `hello@encore.local` | `EncoreDemo2026!` |

In development, choose **Sign in → Explore with the demo account**. Or register a new account to keep your bookings separate. The demo shortcut is omitted from the production build.

For administration, sign in with the credentials you configured before seeding. The **Event studio** tab only appears for admins. Public registration always creates a regular user, even if a caller supplies a role.

Seeding is opt-in and idempotent: it adds missing sample records without resetting events, inventory, passwords or bookings. Sample dates are relative to the first seed run; on a later run, existing events are not moved into the future. Use a **new database path** to get a fresh sample dataset. `npm run seed` refuses to run with `NODE_ENV=production`.

Without `JWT_SECRET`, development uses a temporary random signing key and prints a warning. Restarting the API then invalidates sessions.

### Production build

```bash
npm run build
NODE_ENV=production npm start
```

Express serves the built SPA and API together on port **3001**. A configured `JWT_SECRET` is mandatory in production. Use HTTPS through a reverse proxy and a separate, writable persistent volume for `DATABASE_PATH`. Do not reuse a seeded development database in production, because it contains publicly documented demo credentials. Account creation remains available through the application; provision production admin roles out of band with a trusted database operator.

SQLite is suitable for this single-service kata. Do not place the database on ephemeral serverless storage or run multiple containers with separate copies of it.

### Environment variables

| Variable              | Default                             | Purpose                                                   |
| --------------------- | ----------------------------------- | --------------------------------------------------------- |
| `PORT`                | `3001`                              | API / production HTTP port                                |
| `DATABASE_PATH`       | `./data/encore.db`                  | Persistent SQLite file; parent directory is created       |
| `JWT_SECRET`          | Random temporary key in development | JWT signing key; required in production                   |
| `SEED_ADMIN_EMAIL`    | `admin@encore.local`                | Admin email used only by the development seed             |
| `SEED_ADMIN_PASSWORD` | Unset                               | No admin is seeded until this is supplied                 |
| `API_PORT`            | `3001`                              | Vite proxy target, if running the API on a different port |
| `VITE_PORT`           | `5173`                              | Frontend development port                                 |

## Tests and checks

```bash
npm test                   # API, database transaction and React component tests
npm run test:coverage      # Backend coverage + local HTML report in coverage/
npm run build              # TypeScript checking + production frontend bundle
npm run format:check
npm audit
```

For full browser journeys:

```bash
npx playwright install --with-deps chromium
npm run test:e2e
```

Playwright starts its own API on 3002 and frontend on 5174. It resets **only** `data/e2e.db`, never `data/encore.db`. Browser-test credentials are confined to that test database. The development preview can stay running. If Chromium is installed in a nonstandard location, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable.

The browser suite covers registration → booking → reload → cancellation, category/text/price filters, search type-ahead suggestions, sold-out controls, the full admin CRUD/seat-release flow, and mobile navigation. Reports are generated in `playwright-report/`; traces are retained on failure. Browser tests also refresh the screenshots in `docs/screenshots/`.

**Recorded result:** 63 unit/integration/component tests and 4 Chromium browser journeys passed. Backend coverage is 99.5% statements, 98.8% branches and 100% functions/lines. See the [test report](docs/TEST_REPORT.md) for exact measurements, scope and commands.

The exact checks, and a ready-to-use GitHub Actions workflow, are documented in [docs/CI.md](docs/CI.md). They have been run locally and their results are recorded; the remote GitHub Actions run has not been verified from this workspace.

## API

All `/api/events` and `/api/bookings` routes require `Authorization: Bearer <token>`. Authentication responses are `{ user, token }`; successful resource responses use `{ event }`, `{ events }`, `{ booking }` or `{ bookings }`. Errors have the shape `{ "error": "A clear explanation." }`.

| Method | Route                       | Access        | Purpose                                              |
| ------ | --------------------------- | ------------- | ---------------------------------------------------- |
| POST   | `/api/auth/register`        | Public        | `{ name, email, password }`                          |
| POST   | `/api/auth/login`           | Public        | `{ email, password }`                                |
| GET    | `/api/auth/me`              | Signed in     | Current user, without credentials                    |
| GET    | `/api/events`               | Signed in     | Upcoming events, earliest first                      |
| GET    | `/api/events/search`        | Signed in     | Combined filters listed below                        |
| POST   | `/api/events`               | Admin         | Create an event                                      |
| PUT    | `/api/events/:id`           | Admin         | Update event details                                 |
| DELETE | `/api/events/:id`           | Admin         | Delete an event without booking history; returns 204 |
| POST   | `/api/events/:id/book`      | Signed in     | `{ "tickets": 2 }`                                   |
| POST   | `/api/events/:id/add-seats` | Admin         | `{ "seats": 50 }`                                    |
| GET    | `/api/bookings/me`          | Signed in     | Only the caller's bookings                           |
| POST   | `/api/bookings/:id/cancel`  | Booking owner | Cancel before the start time                         |
| GET    | `/api/health`               | Public        | Basic application/database health                    |

Search parameters: `name`, `venue`, `q` (name or venue), `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`. Filters combine using AND. Text matching is case-insensitive for ASCII; SQL LIKE wildcards in user input are escaped. Price limits are inclusive. Dates accept ISO dates or timestamps. A date-only upper bound means midnight UTC at the start of that date; pass an explicit end-of-day timestamp to include the whole day. The UI does this in IST. Upcoming-only filtering always applies.

Create-event body:

```json
{
  "code": "EN-LIVE-01",
  "name": "An evening of live music",
  "venue": "Ravindra Natya Grah, Indore",
  "category": "concert",
  "dateTime": "2027-01-16T19:00:00+05:30",
  "ticketPrice": 799,
  "seatsAvailable": 120
}
```

Categories: `concert`, `conference`, `sports`, `theatre`. Event codes are case-insensitively unique, normalised to uppercase, and limited to letters, numbers and hyphens. Times require an explicit UTC offset and are stored as UTC. Admin form inputs use the browser's timezone, explicitly labelled; event displays use IST.

`PUT` accepts a nonempty subset of the event's details, **excluding** `seatsAvailable`. Inventory must change through booking, cancellation or the add-seats route. Prices allow at most two decimal places. Initial inventory may be zero; booking and add-seats quantities must be positive integers. Admins may retain past-dated events, but they cannot be booked and are not listed as upcoming.

Status codes: `400` invalid data, `401` missing/invalid/expired authentication, `403` wrong role or booking owner, `404` missing resource, `409` duplicate code/email or a business-rule conflict, `413` oversized request, `429` authentication rate limit.

## Design decisions

### Keep the rules in one place

`server/app.ts` handles HTTP, authentication and validation. `TicketService` owns event and booking operations. `server/database.ts` owns schema creation and transaction boundaries. Zod schemas define accepted inputs, not just what the frontend happens to send.

### No half-bookings

Booking and cancellation use synchronous `BEGIN IMMEDIATE` transactions. The inventory update is conditional on sufficient seats; inserting the booking happens inside the same transaction. Cancellation changes status and restores inventory together. A failed write rolls everything back. Tests inject SQLite trigger failures to prove both rollback paths.

SQLite's write lock serialises writers; WAL and a busy timeout support this single-service application. There are no asynchronous calls inside the transaction callback. The competing-request test sends eight HTTP requests for three seats and verifies exactly three successful bookings; it is not a distributed load test.

### Store money as money

Prices and totals are integer paise in the database, converted to rupees only at the API boundary. Each booking stores its own total. Changing an event's ticket price later cannot change the booking's original total.

### Preserve the record

Bookings are never deleted by cancellation. Events referenced by any booking—including cancelled bookings—cannot be deleted, so personal history remains usable. This is an explicit design choice beyond the brief's deletion endpoint.

### Small security surface

Passwords are hashed with bcrypt; password inputs longer than 72 UTF-8 bytes are rejected at registration. JWT verification fixes the algorithm, issuer and audience, and reads the current role from the database rather than trusting a client role claim. Authentication requests are rate-limited. SQL values are bound parameters; search wildcards are escaped. Helmet sets security headers and the body parser has a 16 KB limit.

Tokens live in session storage, not in a persistent local-storage login. This keeps refresh working within a tab but does not claim to make tokens immune to XSS. A deployed service should evaluate secure HttpOnly cookies, login monitoring and account recovery. Those are outside this kata.

### Deliberate limits

- No payment gateway, email delivery, assigned seating or booking amendment endpoint.
- No refresh-token/revocation system; logout clears the browser token, while issued tokens expire after eight hours.
- Upcoming event search is unpaginated. Fine for the seeded dataset, not an unlimited catalogue.
- Schema version 1 is created at startup; future schema changes need an explicit migration strategy.
- Tests are local Chromium checks, not a Safari/Firefox or screen-reader certification.
- SPA page selection is state-based; there are no shareable per-event URLs.

## Screenshots

These are captures from the running application, not design mockups.

| Discovery                                                | Booking confirmation                                               |
| -------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Event discovery](docs/screenshots/explore-desktop.png) | ![Booking confirmation](docs/screenshots/booking-confirmation.png) |

| My bookings                                      | Admin studio                                       |
| ------------------------------------------------ | -------------------------------------------------- |
| ![My bookings](docs/screenshots/my-bookings.png) | ![Admin studio](docs/screenshots/admin-studio.png) |

[Mobile discovery screenshot](docs/screenshots/explore-mobile.png) · [Signed-out landing](docs/screenshots/landing-desktop.png)

## Repository layout

```text
server/             Express app, validation, SQLite schema, service and seed
src/                React application, components and styles
public/             Local artwork and favicon; no third-party runtime assets
tests/              API, rollback, token, component and browser tests
docs/               Screenshots and recorded test report
prompts/            Instructions for adding the required unedited chat export
```

## Development history

The first test commit defines the backend contract and records a failing run because the implementation modules do not yet exist. The next backend commit implements those contracts and passes the initial API cases. A separate frontend red commit defines ticket-selector and presentation rules, followed by the implementation. Later tests add browser journeys and rollback/security regression coverage. This is the actual development sequence; it is not a reconstructed history claiming every individual feature went through its own red-green cycle.

AI-assisted commits include an Arena.ai co-author trailer. No code was copied from another assessment repository.

## My AI Usage

**Tool used: Arena.ai Agent Mode**, including its coding, shell and image-generation tools.

The agent read the attached assessment, proposed the Encore direction, wrote the initial failing tests, implemented the API and SPA, generated the concert artwork, ran checks and browser journeys, debugged the environment, and drafted this documentation. AI assistance was substantial; this is not represented as a manually authored implementation. The event-poster layouts are local CSS/SVG work produced in this session. The single concert photograph is AI-generated illustration, not a photograph of any listed event.

**Workflow observations:** writing the booking invariants first gave the implementation concrete checks, especially for inventory, ownership and price snapshots. Browser testing caught layout and environment issues that API tests could not. Dependency auditing also led to upgrading the initial test-tool versions. The useful part of the assistance was the rapid feedback loop; the trade-off is that the candidate still needs to understand and independently review the code, trade-offs and tests before presenting it as their submission. This reflection was drafted by the agent, not asserted as the candidate's personal experience.

**Chat history requirement — action still needed:** this repository session does not expose an authentic Arena conversation-export tool. `prompts/README.md` explains how to add the complete, unedited exported conversation, or a complete copy if export is unavailable. No abbreviated or invented transcript has been substituted. **Do not submit until the real history has been added**, including any later sessions used on the assessment. Only redact the personal information, credentials and local paths permitted by the brief.

## Before submitting

- [ ] Read and understand the implementation; replace the agent-authored reflection with your honest personal reflection if appropriate.
- [ ] Export/copy the complete Arena chat into `prompts/` and include every additional AI session.
- [ ] Run the documented checks on your machine.
- [ ] Confirm repository visibility and the fresh-repository/first-commit requirement against when you received the assessment.
- [ ] Commit the final history/export and any subsequent changes with AI co-authorship where applicable.
- [ ] Submit the public repository link, or create and verify a Git bundle as the assessment describes.

The application is runnable locally and in the Arena live preview. It has not been deployed to an external hosting provider or submitted through the assessment form.
