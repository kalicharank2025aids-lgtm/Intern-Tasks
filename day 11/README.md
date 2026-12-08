# Day 11 - PulseWorks API Tests and Security Audit

This is the Day 11 update to the existing PulseWorks app, not a separate application.

## API tests

The Jest + Supertest suite is in `backend/tests/api.test.js`. It covers valid and invalid requests for:

- Register: successful registration, cookie creation, and invalid input
- Login: valid credentials, incorrect password, and malformed input
- Dashboard: authenticated summary response, unauthenticated access, and invalid status filter
- Analytics: valid period and response, unauthenticated access, and unsupported period

Run the suite from `backend/`:

```powershell
npm install
npm test
```

The API tests mock the database models, so no running MongoDB instance is required.

Result: **1 test suite passed; 9 tests passed; 0 failed.** The screenshot is `Jest execution screenshot.png`. The HTML report is included as `Jest execution report.html`.

The APIs are available at `GET /api/dashboard` and `GET /api/analytics`; both require the existing auth cookie. Invalid request data returns HTTP 400.

## Dependency security audit

Before fixes, `npm audit` identified the transitive `ws` package in the frontend:

- **Severity:** High
- **Affected package/range:** `ws` 8.0.0 to 8.22.2
- **Path:** `socket.io-client` -> `engine.io-client` -> `ws`
- **Impact:** An unbounded automatic pong-response issue could cause memory exhaustion and denial of service for a WebSocket service.

`npm audit fix` was attempted. npm proposed a forced downgrade of `socket.io-client` to 4.2.0, so that breaking workaround was avoided. Instead, the frontend pins the compatible patched `ws` line with an npm override (`^8.23.1`), preserving `socket.io-client` 4.8.4.

The backend audit also found moderate `glob` and `minimatch` advisories in development/test dependencies. `nodemon` was pinned to 3.1.11, and npm overrides use patched `glob` 14.0.6+ and `minimatch` 11.0.8+.

After remediation, `npm audit` reports **0 vulnerabilities** in both `backend/` and `frontend/`.
