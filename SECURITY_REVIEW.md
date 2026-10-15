# QuizPro security review — first remediation pass

This document records the changes in this copy. The original uploaded ZIP was not modified.

## Fixed in this pass

- Public `GET /api/questions/:topicId` now returns question text, options, IDs, and topic IDs without the correct-answer field.
- Added `GET /api/admin/questions/topic/:topicId`, protected by JWT authentication and the database-backed admin role, for the Admin Questions editor to retrieve answer keys.
- Removed the local JavaScript question-bank files and the importer that depended on them. Categories, topics, and questions are loaded from MySQL; keep a secure SQL backup for recovery or new environment setup.
- Quiz submission now sends question IDs and selected option text. The backend fetches correct answers from MySQL, calculates score/percentage, creates answer details, and saves the result. The result page stores the server-returned graded result.
- Required backend environment variables are validated at startup; the JWT secret must be at least 32 characters.
- The backend checks the MySQL connection before listening and exits instead of starting with a broken database connection.
- CORS origins are configurable with `FRONTEND_URL` or comma-separated `FRONTEND_URLS`; localhost origins are allowed only outside production.
- Added basic security response headers and a health endpoint that checks database connectivity.
- Added basic in-memory rate limiting to login and registration.
- Authenticated requests now re-check the user in MySQL, including current account status and current role, so a disabled user or removed admin role cannot continue relying on an old token.
- New registrations and admin password resets require at least 12 characters.
- Replaced hardcoded frontend API URLs with `VITE_API_URL` (must include `/api`).
- Added `.env` ignore rules and safe environment examples. No real `.env` file or credentials are included.
- Added local setup and deployment notes to `README.md`.

## Validation performed

- `node --check backend/server.js`: passed.
- Parsed 64 JavaScript/JSX source files with Babel parser: zero syntax errors.
- Checked relative source imports: no missing relative imports detected.
- Reviewed the public question route: it no longer selects or returns `correct_answer`.

## Not yet verified / remaining work

- A full Vite production build could not be run in this environment because dependency installation stalled. Run `npm ci` and `npm run build` on the target platform before deployment.
- End-to-end tests against a live MySQL instance were not run here.
- The in-memory auth limiter is per-process only. Use a shared store-backed limiter for multi-instance production hosting.
- JWTs are still stored in `sessionStorage`; a production architecture using secure HttpOnly cookies and CSRF protection remains a future hardening step.
- Production deployment still needs a dedicated least-privilege database account, separate development/production databases, HTTPS, real hosting environment variables, and a reviewed database backup/migration plan.
- The local question-bank source files and importer have been removed. Restore question data from a verified SQL backup if a database needs to be recreated. Do not expose the Vite development server publicly; deploy only the production build.
