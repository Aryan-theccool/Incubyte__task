# Encore — test report

Recorded locally on 11 December 2026. Runtime: Node.js 22.22.3 on Linux, npm 10.9.8.

## Results

| Check                                      | Result                                         |
| ------------------------------------------ | ---------------------------------------------- |
| Vitest API / transaction / component tests | 63 passed, 0 failed (5 files)                  |
| Playwright Chromium journeys               | 4 passed, 0 failed                             |
| TypeScript + Vite production build         | Passed                                         |
| Dependency audit                           | 0 known vulnerabilities at the time of the run |

Machine-readable Vitest results and backend coverage are included alongside this document. Reports are point-in-time results, not a guarantee of future registry/audit status.

## Coverage scope

V8 coverage measures `server/app.ts`, `server/database.ts`, `server/service.ts` and `server/validation.ts`. Startup wiring and the sample-data seed are excluded. **These numbers are backend coverage, not full-stack coverage.** React has nine focused component/presentation tests and the separate browser journeys; no frontend coverage percentage is claimed.

Recorded totals: **99.53% statements, 98.80% branches, 100% functions and 100% lines**. Enforced global minimums are 90% statements, 85% branches, 95% functions and 95% lines. Exact measured values are recorded in `coverage-summary.json`.

## What was exercised

### 40 HTTP integration cases

The integration suite uses a fresh **on-disk** SQLite database for each case and makes real HTTP requests to the Express application via Supertest. Cases cover registration, case-insensitive email uniqueness, password hashing, login errors, authentication, all admin permissions, unique event codes on create/update, invalid event data, upcoming-only lists, combined filters, escaped search wildcards, invalid ranges, seat addition, deletion safeguards, booking totals, persistence on a second connection, invalid quantities, overselling, past events, booking ownership, exactly-once cancellation and malformed requests.

The eight-requests/three-seats case checks competing HTTP requests within a single Express process. It is not a multi-host load test or a measurement of throughput.

### 6 request-hardening cases

Passwords over bcrypt's 72-byte limit are rejected at login as well as registration. This was written as a failing test first: a Unicode password could log in with ignored bytes appended. Also covers payload limits, authentication throttling, redacted internal errors with rollback, health checks, `q` matching both fields and inventory overflow.

### 8 transaction/security cases

SQLite triggers deliberately fail the booking insert and seat return to verify that inventory/status cannot be partially changed. Another case verifies that a failed transaction releases the lock. Token cases cover expiration, wrong audience, deleted users, a forged role claim and insecure signing-secret configuration.

These tests supplement the initial red-green work as regression/robustness checks; they were not all written before the corresponding implementation.

### 9 React/presentation cases

Accessible ticket quantity controls at their lower and upper limits; sold-out/past event availability; cancellation eligibility; rupee formatting including fractional prices and free events. The type-ahead suite covers debounced suggestions from the authenticated search endpoint, clicking and keyboard picking, Escape dismissal and the signed-out path that fetches nothing.

### 4 Chromium journeys

1. Register, reserve two tickets, inspect confirmation, reload, view persisted booking, cancel and inspect cancellation history.
2. Filter by category, event name and a zero-price upper bound; pick the seeded artist suggestion from the type-ahead list; verify sold-out booking is disabled.
3. Sign in as an admin, create an event, edit it, release five seats and delete it.
4. Use a 390 × 844 viewport; check no horizontal overflow, keyboard dialog dismissal and mobile navigation.

Screenshots in `screenshots/` were captured from the running application. E2E tests use their own disposable database and test-only admin credentials.

## Production smoke check

After `npm run build`, the production server was started on an alternate port with `NODE_ENV=production`, a random 32-byte `JWT_SECRET` and a temporary database path. `/api/health` returned 200, the built SPA was served at `/`, an unknown client route returned the SPA (200) rather than a 404 API error, and a new registration returned 201. The temporary database was then deleted. This confirms static serving and production startup; it is not a deployment.

## Reproduce

```bash
npm ci
npm run build
npm run test:coverage
npx playwright install --with-deps chromium
npm run test:e2e
npm run format:check
npm audit
```

This sandbox did not have a system browser or the normal browser download hosts available. The recorded browser runs used a Chromium executable extracted from the npm-distributed `@sparticuz/chromium` package, with the executable supplied via `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. That temporary browser package/binary is not a project dependency or deliverable. Normal local/CI setup uses Playwright's documented install command above.

## Limits

No claim is made about external deployment, remote CI success, payments, distributed concurrency, Safari/Firefox compatibility, penetration testing or formal accessibility conformance. The application was checked locally; see [CI.md](CI.md) for the repeatable check list and an optional GitHub Actions workflow.
