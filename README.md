# QuizPro

QuizPro is a React/Vite frontend with a Node.js/Express API and MySQL database.

## Local setup

### 1. Configure the backend

1. Open a terminal in `backend/`.
2. Copy `backend/.env.example` to `backend/.env`.
3. Set `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and `DB_PORT` to your local MySQL values.
4. Generate a JWT secret with Node.js:

   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```

   Paste the generated value into `JWT_SECRET` in `backend/.env`. Never commit or share the real `.env` file.
5. Install and start the backend:

   ```bash
   npm install
   npm start
   ```

The API checks required environment variables and verifies the database connection before it starts listening. If startup fails, read the terminal error and correct the configuration first.

### 2. Configure the frontend

1. In the project root, copy `.env.example` to `.env`.
2. Keep `VITE_API_URL=http://localhost:5000/api` for local development.
3. Install and start Vite from the project root:

   ```bash
   npm install
   npm run dev
   ```

For production, set `VITE_API_URL` to the deployed backend URL ending in `/api`, and set `FRONTEND_URL` (or comma-separated `FRONTEND_URLS`) on the backend to the exact deployed frontend origin(s).

### 3. Question bank and database backup

QuizPro loads categories, quizzes/topics, and questions from MySQL. The local JavaScript question bank and its one-time importer are intentionally not included in this copy. Keep a secure SQL database export/backup so the question bank can be restored if needed. Before restoring or importing a backup, verify the target database and take a fresh backup; never restore over a production database without checking the target.

## Security notes

- The public question API returns question text and options only. Correct answers are fetched only through an admin-protected endpoint or used internally by server-side grading.
- Quiz results are graded by the backend from question IDs and submitted option text; the browser does not supply the trusted score or answer key.
- Login and registration have basic per-process rate limiting. For multi-instance hosting, replace it with a shared-store rate limiter.
- Existing account status and role are checked from MySQL for authenticated API requests, so disabling an account or removing its admin role affects existing JWTs.
- Keep development and production databases separate. Do not use the MySQL `root` account for the hosted application; create a dedicated least-privilege database user.
- Use HTTPS in production. Configure production environment variables in the hosting dashboard; never commit `.env` files.
- JWTs are currently stored in browser `sessionStorage`; this reduces persistence compared with `localStorage` but remains accessible to JavaScript. A future production-hardening step is moving to secure HttpOnly cookies with CSRF protections.

## Environment variables

Frontend (`.env` at the project root): `VITE_API_URL`.

Backend (`backend/.env` locally or hosting environment variables): `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `JWT_SECRET`, `PORT`, `NODE_ENV`, and `FRONTEND_URL`/`FRONTEND_URLS`.
