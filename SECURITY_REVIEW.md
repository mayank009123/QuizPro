# QuizPro Security Review

This document reflects the current security controls implemented in the QuizPro codebase, areas verified by code review, and remaining hardening steps for production deployment.

---

## Implemented Security Controls

### Authentication & Session Management
- **Host-Only HttpOnly Cookie (`quizProToken`)**: JWTs are issued in an `HttpOnly`, `SameSite=Lax` cookie (`maxAge: 24h`) with `Secure` enabled when `NODE_ENV === "production"`. The `Domain` attribute is intentionally omitted so cookies remain host-only.
- **No Client-Side Token Access**: `apiFetch` in `src/utils/http.js` uses `credentials: "include"` and explicitly strips any `Authorization` header so JavaScript never reads or attaches bearer tokens.
- **Local Dev Tab Isolation**: `index.html` redirects `localhost` / `127.0.0.1` visits to a random `tab-<hex>.localhost` origin, and `src/utils/api.js` aligns the API hostname accordingly. In non-production mode, `backend/server.js` enforces `isMatchingTabOrigin` so a tab cannot send authenticated requests to another tab's hostname.
- **Database-Backed Session Verification**: `authenticateToken` verifies the JWT signature and re-queries MySQL (`SELECT id, user_id, role, status FROM users WHERE id = ? LIMIT 1`) on every authenticated request. Deleted or `disabled` accounts are rejected immediately, and the current database `role` is always used instead of trusting stale JWT claims.
- **Password Policy & Hashing**: Registration (`POST /api/auth/register`) and admin password resets require passwords of at least 12 characters, hashed with `bcryptjs`.

### CSRF & Origin Protection
- **Strict CORS Policy**: Allowed origins are configured via `FRONTEND_URLS` (comma-separated) or `FRONTEND_URL`. Localhost and `tab-*.localhost` origins are permitted only when `NODE_ENV !== "production"`.
- **State-Changing Request Guards**: All `POST`, `PUT`, `PATCH`, and `DELETE` requests must come from an allowed `Origin` (matching the tab host in local dev) and include the custom header `X-Requested-With: QuizPro`.

### Authorization & Data Isolation
- **Answer Key Protection**:
  - Public `GET /api/questions/:topicId` and authenticated `GET /api/adaptive-questions/:topicId` only return `status = 'approved'` questions and never select or return `correct_answer`.
  - `GET /api/admin/questions/topic/:topicId` is protected by `authenticateToken` and `requireAdmin` for the Admin Questions editor.
- **Server-Side Quiz Grading**: `POST /api/results` accepts `topic_id` and `{ question_id, userAnswer }` pairs, verifies all question IDs are unique and belong to the approved topic in MySQL, validates that each non-empty answer matches one of the four stored options, and computes `score`, `percentage`, and `quiz_details` strictly on the server.
- **User-Scoped Adaptive History**: `GET /api/adaptive-questions/:topicId` requires `authenticateToken` and scopes recent attempt queries to `req.user.id`.
- **Admin-Only AI & Import Endpoints**:
  - `POST /api/admin/ai/generate-questions` and `POST /api/admin/ai/approve-questions` require `authenticateToken` + `requireAdmin`. Generated questions are validated, checked for completeness and duplicates, and staged in the admin browser's `sessionStorage` until explicitly approved.
  - `POST /api/admin/question-content/import` and `backend/importQuestions.js` import JSON question banks into empty tables inside a database transaction (`backend/importQuestions.js` refuses to run if categories, topics, or questions already exist).

### Infrastructure, Headers & Input Hardening
- **Startup Environment & DB Checks**: `backend/server.js` validates `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `JWT_SECRET` (minimum 32 characters) and verifies MySQL connectivity before listening.
- **Health Endpoint**: `GET /health` tests database connectivity and returns `503` if MySQL is unavailable.
- **Security Response Headers**: Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Strict-Transport-Security: max-age=31536000; includeSubDomains` in `production`.
- **Request Limits & Parameterized Queries**: Express JSON body size is capped at `1mb`, and all SQL queries use `mysql2/promise` parameterized placeholders.
- **Auth Rate Limiting**: `authRateLimit` throttles login and registration endpoints to 10 attempts per 15 minutes per IP and path.
- **Secret Hygiene**: `.gitignore` excludes `.env` files, and `.env.example` / `backend/.env.example` contain placeholder values only.

---

## Verification Status

### Verified by Code Inspection
- Confirmed `GET /api/questions/:topicId` and `GET /api/adaptive-questions/:topicId` omit `correct_answer` and filter by `status = 'approved'`.
- Confirmed `POST /api/results` grades submissions server-side against MySQL records and stores results under `req.user.id`.
- Confirmed `authenticateToken` and `requireAdmin` enforce database-backed role/status checks and protect all `/api/admin/*` routes.
- Confirmed `apiFetch` (`src/utils/http.js`) and `backend/server.js` enforce `HttpOnly` cookie auth and `X-Requested-With: QuizPro` CSRF checks.

### Not Run in This Environment / Pending on Target Host
- **Syntax, Lint & Production Build**: Run `node --check backend/server.js`, `npm run lint`, and `npm run build` on the target host before deployment.
- **End-to-End & Integration Tests**: Automated end-to-end tests against a live MySQL instance and Ollama service have not been executed here.

---

## Remaining Work for Production Deployment

1. **Shared Rate Limiter**: Replace the in-memory `authAttemptBuckets` map with a shared store-backed rate limiter (e.g., Redis) if deploying multiple backend instances.
2. **Least-Privilege Database Account**: Provision a dedicated MySQL user (`quizpro_app`) with only `SELECT`, `INSERT`, `UPDATE`, and `DELETE` permissions on `quizpro` (run `backend/schema.sql` and `database/` migrations separately using an administrative migration role).
3. **HTTPS & Cookie Security**: Serve both frontend and backend over HTTPS with `NODE_ENV=production` so `Secure` cookies and HSTS are active.
4. **Ollama Network Isolation**: Keep `OLLAMA_URL` bound to loopback (`127.0.0.1:11434`) or an isolated private network; never expose the Ollama API directly to the public internet.
5. **Content Security Policy (CSP)**: Consider adding a strict `Content-Security-Policy` header in production (note that `index.html` currently uses an inline `<script>` for the local-dev `tab-*.localhost` redirect, which is a no-op outside `localhost`/`127.0.0.1` and would need a nonce/hash or externalization if CSP disallows `'unsafe-inline'`).
6. **Backup & Recovery**: Maintain regular encrypted backups of MySQL (`quizpro-backup.sql` or `mysqldump`) and never expose the Vite dev server publicly.
