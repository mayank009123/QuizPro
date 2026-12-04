# QuizPro 🚀

QuizPro is a full-stack quiz and learning assessment platform built with a **React 19 / Vite** frontend, a **Node.js / Express 5** REST API, a **MySQL** database, and optional local AI question generation powered by **Ollama**.

---

## ✨ Features

### 🎓 Student & Quiz Taker Experience
- **Categorized Quiz Library**: Browse topics across categories with responsive card-based navigation.
- **Adaptive Question Selection**: Dynamically tunes question difficulty (`easy`, `medium`, `challenging`, `hard`) via `/api/adaptive-questions/:topicId` based on the learner's last 5 quiz attempts for that topic.
- **Randomized Question Sets**: Shuffles selected questions per attempt to reduce pattern memorization.
- **Secure Server-Side Grading**: Answers and final scores are verified and computed strictly on the backend (`POST /api/results`); public question endpoints never expose `correct_answer`.
- **Exam Navigation Protection**: Prevents accidental abandonment during an active quiz through navbar/footer guards.
- **History & Detailed Analytics**: View past attempts, review score percentages, and inspect question-by-question breakdowns.
- **Light & Dark Theme**: Built-in glassmorphism UI with responsive dark/light mode support.

### 🤖 Local AI Question Generator (Ollama)
- **Local LLM Integration**: Generates multiple-choice questions on demand using local Ollama models (default: `qwen2.5:1.5b`).
- **Strict Format Enforcement & Validation**: Validates that every generated question has 4 distinct non-empty options, a valid unambiguous answer, and complete code snippets when applicable.
- **Answer Normalization**: Recognizes and maps letter labels (`A`–`D`), numeric choices, prefix labels (`Option A: ...`), and exact option text matches.
- **Multi-Attempt Auto-Retry**: Automatically retries generation (up to 3 passes) if a local model produces malformed or partial output.
- **Dual Duplicate Prevention**: Checks new questions against both approved MySQL entries and the temporary review queue.
- **Staging Review Queue**: Generated questions are staged in the admin browser's `sessionStorage` review queue and committed to MySQL (`status = 'approved'`, `source = 'ai'`) only upon explicit admin approval.

### 🛡️ Admin Management Panel
- **Question Bank CRUD**: Add, edit, approve, and delete questions, categories, and topics.
- **User Administration**: Manage registered users, reset passwords, and toggle account status (`active` / `disabled`). Administrator roles can be assigned directly in MySQL.
- **Analytics & Dashboard Statistics**: Overview of registered users, quiz attempts, and category engagement.

### 🔒 Security & Privacy Architecture
- **Host-Only HttpOnly Cookie Auth**: JWTs are stored in a host-only `HttpOnly`, `SameSite=Lax` cookie (`quizProToken`, with `Secure` enabled in `production`). Frontend JavaScript never reads or stores the JWT.
- **Tab-Isolated Sessions (Local Development)**: In `index.html`, tabs opened at `http://localhost:5173` or `127.0.0.1:5173` are redirected to a unique `tab-<random>.localhost` hostname, and `src/utils/api.js` maps the API host to match. The backend enforces matching tab origins so each tab maintains an isolated session cookie.
- **CSRF Defense-in-Depth**: State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) must come from an allowed `Origin` and include the `X-Requested-With: QuizPro` header (sent by `apiFetch` in `src/utils/http.js`).
- **Database-Validated Roles & Status**: Authenticated endpoints re-check the user's `role` and `status` in MySQL on every request, immediately revoking access if an account is disabled, deleted, or demoted.
- **Brute-Force Rate Limiting**: Per-process throttling (`10` attempts per `15` minutes per IP and path) on login and registration endpoints.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 7, Vanilla CSS |
| **Backend** | Node.js, Express 5, `mysql2/promise`, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv` |
| **Database** | MySQL 8.0+ / MariaDB 10.4+ |
| **AI Model** | Ollama (`qwen2.5:1.5b` or custom local models) |

---

## 📁 Project Structure

```text
QuizPro/
├── backend/
│   ├── .env.example          # Backend environment variable template
│   ├── importQuestions.js    # CLI JSON question importer for empty databases
│   ├── package.json          # Backend dependencies (Express, MySQL2, JWT, etc.)
│   ├── quizpro-backup.sql    # Database backup dump
│   ├── schema.sql            # Database schema & initial tables
│   └── server.js             # Main Express API server & routes
├── database/                 # Database migrations (001_add_question_difficulty.sql)
├── public/                   # Static assets & public icons
├── src/
│   ├── assets/               # Images and logo assets
│   ├── components/           # Reusable UI components (Navbar, Footer, QuestionCard, Guards)
│   ├── pages/                # Application routes (Dashboard, Quiz, Admin, History, etc.)
│   ├── utils/                # API client, fetch wrapper (HttpOnly cookie auth), quiz logic
│   ├── App.css               # Core styling & glassmorphism system
│   ├── App.jsx               # Router & route definitions
│   ├── index.css             # Base styles
│   ├── main.jsx              # Application entrypoint
│   └── user-modern.css       # User dashboard & modern theme styles
├── .env.example              # Frontend environment variable template
├── index.html                # App shell & local dev tab-isolation redirect
├── package.json              # Frontend dependencies (React, Vite, React Router)
├── vite.config.js            # Vite configuration
├── SECURITY_REVIEW.md        # Security architecture & remediation status
└── README.md                 # Project documentation
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** (v18.0.0 or higher recommended)
- **MySQL** (v8.0+ or MariaDB v10.4+)
- **Ollama** (optional, required only for local AI question generation)

---

### 1. Database Setup

1. Start your local MySQL server.
2. Create the QuizPro database:
   ```sql
   CREATE DATABASE quizpro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. Import the initial schema:
   ```bash
   mysql -u root -p quizpro < backend/schema.sql
   ```
   *(Optionally, import `backend/quizpro-backup.sql` if restoring sample categories and questions, or run `npm run import` inside `backend/` with a `questions.json` file when the question tables are empty).*

   > [!NOTE]
   > If importing `backend/quizpro-backup.sql`, run the difficulty migration immediately after if the column is not yet present:
   > ```bash
   > mysql -u root -p quizpro < database/001_add_question_difficulty.sql
   > ```
   > All existing sample questions will default to `medium` difficulty until varied difficulties are assigned.
   > Register a user in the app, then promote it to admin in MySQL using their `user_id` or `email`:
   > ```sql
   > UPDATE users SET role = 'admin' WHERE user_id = '<your-user-id>';
   > ```

---

### 2. Backend Setup

1. Open a terminal and navigate to `backend/`:
   ```bash
   cd backend
   ```
2. Copy the environment configuration:
   ```bash
   cp .env.example .env
   ```
3. Generate a strong 64-character+ JWT secret:
   ```bash
   node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
   ```
4. Configure your `backend/.env` file (see [backend/.env.example](backend/.env.example)):
   ```env
   DB_HOST=localhost
   DB_USER=quizpro_app
   DB_PASSWORD=your_strong_database_password
   DB_NAME=quizpro
   DB_PORT=3306
   JWT_SECRET=your_generated_secret_at_least_32_characters
   PORT=5000
   NODE_ENV=development
   FRONTEND_URL=http://localhost:5173

   # Ollama Configuration (optional)
   OLLAMA_URL=http://127.0.0.1:11434
   OLLAMA_MODEL=qwen2.5:1.5b
   ```
5. Install dependencies and start the backend:
   ```bash
   npm install
   npm start
   ```
   The backend validates required environment variables, verifies database connectivity, and ensures `quiz_questions.source` and `quiz_questions.status` columns exist before listening on `http://localhost:5000`.

---

### 3. Frontend Setup

1. In the project root, copy the frontend environment template:
   ```bash
   cp .env.example .env
   ```
2. Verify `VITE_API_URL` points to your backend API endpoint:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```
3. Install dependencies and launch the Vite development server:
   ```bash
   npm install
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173` (which will redirect to a `tab-<hex>.localhost` origin in local development for per-tab session isolation).

---

### 4. Ollama Setup (Local AI Generation)

To generate questions using the local AI generator:

1. Install Ollama from [ollama.com](https://ollama.com).
2. Pull and start the recommended model:
   ```bash
   ollama pull qwen2.5:1.5b
   ollama run qwen2.5:1.5b
   ```
3. Verify Ollama is running at `http://127.0.0.1:11434`.
4. Log in as an administrator on QuizPro, navigate to **Admin Panel > Questions**, open the AI generator, select your topic, difficulty, and question count, and click **Generate**. Review and approve staged questions to save them to MySQL.

---

## ⚙️ Environment Variables Reference

### Frontend (`.env` in root)
| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_API_URL` | Base URL of the backend API (must include `/api` suffix) | `http://localhost:5000/api` |

### Backend (`backend/.env`)
| Variable | Description | Required | Default |
| :--- | :--- | :---: | :--- |
| `DB_HOST` | MySQL hostname or IP address | Yes | — |
| `DB_USER` | MySQL database username | Yes | — |
| `DB_PASSWORD` | MySQL database password | Yes | — |
| `DB_NAME` | MySQL database name | Yes | — |
| `DB_PORT` | MySQL port number | No | `3306` |
| `JWT_SECRET` | Secret key for signing JWT tokens (min. 32 chars) | Yes | — |
| `PORT` | Port for Express backend server | No | `5000` |
| `NODE_ENV` | Environment mode (`development` or `production`) | No | `development` |
| `FRONTEND_URL` | Allowed frontend origin for CORS | No | — |
| `FRONTEND_URLS` | Comma-separated list of allowed frontend origins (overrides `FRONTEND_URL` when set) | No | — |
| `OLLAMA_URL` | Local or private Ollama server API URL | No | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | Ollama model identifier for question generation | No | `qwen2.5:1.5b` |

---

## 🔒 Security Best Practices for Production

- **Dedicated Database User**: Never connect using the MySQL `root` user in production. Create a dedicated least-privilege user (`quizpro_app`) with permissions limited to `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on the `quizpro` schema (note: run schema migrations separately so the runtime user does not need `ALTER` privileges).
- **HTTPS Enforcement**: Always deploy behind HTTPS. In `NODE_ENV=production`, QuizPro sets `Strict-Transport-Security` and marks the `quizProToken` auth cookie as `Secure`.
- **Production Build**: Do not deploy the Vite development server in production. Run `npm run build` and serve the static files from `dist/` via a web server or CDN.
- **Environment Secrets**: Never commit `.env` files to source control. Configure secrets directly in your deployment provider's environment settings.

---

## 📄 License

This project is licensed under the [ISC License](LICENSE).
