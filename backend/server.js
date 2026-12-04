import process from "node:process";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5000;

/* =========================================================
   ENVIRONMENT VALIDATION
========================================================= */

const requiredEnv = ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME", "JWT_SECRET"];
const missingEnv = requiredEnv.filter((variable) => !process.env[variable]);
if (missingEnv.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnv.join(", ")}`);
}
if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters. Generate a strong random secret before starting QuizPro.");
}

/* =========================================================
   MIDDLEWARE
========================================================= */



const configuredOrigins = (process.env.FRONTEND_URLS || process.env.FRONTEND_URL || "")
  .split(",").map((origin) => origin.trim()).filter(Boolean);
const allowedOrigins = new Set(configuredOrigins);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;

  // Local development: allow localhost, 127.0.0.1, and all tab-*.localhost subdomains on any dev port
  if (process.env.NODE_ENV !== "production") {
    if (
      origin === "http://localhost:5173" ||
      origin === "http://127.0.0.1:5173" ||
      origin === "http://localhost:5000" ||
      origin === "http://127.0.0.1:5000"
    ) {
      return true;
    }
    // Allow any localhost port or tab-<hex>.localhost subdomain
    if (/^http:\/\/(tab-[a-f0-9]+|[a-z0-9-]+)\.localhost(:\d+)?$/i.test(origin)) {
      return true;
    }
    if (/^http:\/\/localhost(:\d+)?$/i.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin)) {
      return true;
    }
  }
  return false;
};

const isMatchingTabOrigin = (origin, requestHost) => {
  if (!origin || process.env.NODE_ENV === "production") return true;
  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.hostname.toLowerCase();
    const reqHost = String(requestHost || "").split(":")[0].toLowerCase();

    // Standard localhost connections always match
    if (originHost === "localhost" || originHost === "127.0.0.1") return true;
    if (reqHost === "localhost" || reqHost === "127.0.0.1") return true;

    // For tab-specific subdomains, verify they match
    if (/^tab-[a-f0-9]+\.localhost$/i.test(originHost)) {
      return originHost === reqHost;
    }
    return true;
  } catch {
    return false;
  }
};

// 1. CORS middleware must run first to handle preflight OPTIONS cleanly
app.use(cors({
  origin(origin, callback) {
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by QuizPro CORS policy."));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-Requested-With", "Authorization", "Accept"],
}));

// 2. Reject cross-tab subdomain requests (skip OPTIONS preflight so CORS always succeeds)
app.use((req, res, next) => {
  if (req.method === "OPTIONS") return next();
  const origin = req.headers.origin;
  if (origin && !isMatchingTabOrigin(origin, req.hostname)) {
    return res.status(403).json({ message: "A tab can only access its own QuizPro session host." });
  }
  return next();
});

// 3. Cookie-authenticated state-changing requests require both an approved Origin
// and the custom header. This is the application's CSRF defense-in-depth.
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (!isAllowedOrigin(origin) || !isMatchingTabOrigin(origin, req.hostname)) {
    return res.status(403).json({ message: "Request origin is not allowed." });
  }
  if (req.headers["x-requested-with"] !== "QuizPro") {
    return res.status(403).json({ message: "Missing required request header." });
  }
  return next();
});

app.use(
  express.json({
    limit: "1mb",
  })
);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// Basic per-process throttling for login and registration endpoints.
// For multi-instance hosting, use a shared store-backed rate limiter.
const authAttemptBuckets = new Map();
function authRateLimit(req, res, next) {
  const now = Date.now();
  const key = `${req.ip || req.socket.remoteAddress || "unknown"}:${req.path}`;
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 10;
  const recent = (authAttemptBuckets.get(key) || []).filter((timestamp) => now - timestamp < windowMs);
  if (authAttemptBuckets.size > 1000) {
    for (const [bucketKey, timestamps] of authAttemptBuckets.entries()) {
      if (!timestamps.some((timestamp) => now - timestamp < windowMs)) authAttemptBuckets.delete(bucketKey);
    }
  }
  if (recent.length >= maxAttempts) {
    res.setHeader("Retry-After", String(Math.ceil((windowMs - (now - recent[0])) / 1000)));
    return res.status(429).json({ message: "Too many authentication attempts. Please try again later." });
  }
  recent.push(now);
  authAttemptBuckets.set(key, recent);
  return next();
}

/* =========================================================
   DATABASE
========================================================= */

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/* =========================================================
   TEST DATABASE CONNECTION
========================================================= */

async function testDatabase() {
  const connection = await db.getConnection();
  try {
    await connection.query("SELECT 1");
    console.log("MySQL connected successfully.");
  } finally {
    connection.release();
  }
}

/* =========================================================
   JWT COOKIE AUTHENTICATION
   Each local tab gets a unique *.localhost hostname. The JWT is stored in a
   host-only HttpOnly cookie, so separate tab hosts cannot overwrite each other.
========================================================= */

const AUTH_COOKIE_NAME = "quizProToken";
const AUTH_COOKIE_MAX_AGE = 24 * 60 * 60 * 1000;
const authCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: AUTH_COOKIE_MAX_AGE,
};

function setAuthCookie(res, token) {
  // Intentionally omit Domain: this must remain a host-only cookie.
  res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions);
}

function getCookieValue(req, cookieName) {
  const cookieHeader = req.headers.cookie || "";
  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0) continue;
    const name = item.slice(0, separator).trim();
    if (name === cookieName) return item.slice(separator + 1).trim();
  }
  return "";
}

async function authenticateToken(req, res, next) {
  const token = getCookieValue(req, AUTH_COOKIE_NAME);

  if (!token) {
    return res.status(401).json({ message: "Authentication session is required." });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = Number(decoded.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ message: "Invalid authenticated user." });
    }
    const [rows] = await db.execute(
      "SELECT id, user_id, role, status FROM users WHERE id = ? LIMIT 1",
      [userId]
    );
    if (!rows.length) return res.status(401).json({ message: "The account for this session no longer exists." });
    if (rows[0].status === "disabled") {
      return res.status(403).json({ message: "This account has been disabled." });
    }
    // Always use current database role/status, not stale values inside the JWT.
    req.user = { ...decoded, id: Number(rows[0].id), user_id: rows[0].user_id, role: rows[0].role };
    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError" || error?.name === "NotBeforeError") {
      return res.status(403).json({ message: "Invalid or expired token." });
    }
    console.error("Authentication verification failed:", error);
    return res.status(500).json({ message: "Unable to verify your session right now." });
  }
}

/* =========================================================
   ADMIN AUTHORIZATION
========================================================= */

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      message: "Authentication required.",
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "Admin access required.",
    });
  }

  next();
}

/* =========================================================
   BASIC ROUTE
========================================================= */

app.get("/", (req, res) => {
  res.json({
    message: "QuizPro backend is running.",
  });
});

app.get("/health", async (req, res) => {
  try {
    await db.execute("SELECT 1");
    return res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check database failure:", error.message);
    return res.status(503).json({ status: "unavailable", database: "disconnected" });
  }
});

/* =========================================================
   REGISTER
========================================================= */

app.post(
  "/api/auth/register",
  authRateLimit,
  async (req, res) => {
    try {
      const {
        user_id,
        name,
        email,
        password,
      } = req.body;

      const cleanUserId =
        typeof user_id === "string"
          ? user_id.trim()
          : "";

      const cleanName =
        typeof name === "string"
          ? name.trim()
          : "";

      const cleanEmail =
        typeof email === "string"
          ? email.trim().toLowerCase()
          : "";

      const cleanPassword =
        typeof password === "string"
          ? password
          : "";

      if (
        !cleanUserId ||
        !cleanName ||
        !cleanEmail ||
        !cleanPassword
      ) {
        return res.status(400).json({
          message: "All fields are required.",
        });
      }

      if (cleanUserId.length > 50) {
        return res.status(400).json({
          message:
            "User ID must be 50 characters or less.",
        });
      }

      if (cleanName.length > 100) {
        return res.status(400).json({
          message:
            "Name must be 100 characters or less.",
        });
      }

      if (cleanEmail.length > 150) {
        return res.status(400).json({
          message:
            "Email must be 150 characters or less.",
        });
      }

      const emailRegex =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({
          message:
            "Please enter a valid email address.",
        });
      }

      if (cleanPassword.length < 12) {
        return res.status(400).json({
          message:
            "Password must be at least 12 characters.",
        });
      }

      const [existingUser] =
        await db.execute(
          `
          SELECT id
          FROM users
          WHERE user_id = ?
          `,
          [cleanUserId]
        );

      if (existingUser.length > 0) {
        return res.status(409).json({
          message: "User ID already exists.",
        });
      }

      const [existingEmail] =
        await db.execute(
          `
          SELECT id
          FROM users
          WHERE email = ?
          `,
          [cleanEmail]
        );

      if (existingEmail.length > 0) {
        return res.status(409).json({
          message: "Email already exists.",
        });
      }

      const passwordHash =
        await bcrypt.hash(
          cleanPassword,
          10
        );

      const [result] =
        await db.execute(
          `
          INSERT INTO users
          (
            user_id,
            name,
            email,
            password_hash,
            role
          )
          VALUES (?, ?, ?, ?, ?)
          `,
          [
            cleanUserId,
            cleanName,
            cleanEmail,
            passwordHash,
            "user",
          ]
        );

      const token = jwt.sign(
        {
          id: result.insertId,
          user_id: cleanUserId,
          role: "user",
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "1d",
        }
      );


      setAuthCookie(res, token);

      return res.status(201).json({
        message:
          "Registration successful.",
        user: {
          id: result.insertId,
          user_id: cleanUserId,
          name: cleanName,
          email: cleanEmail,
          role: "user",
        },
      });
    } catch (error) {
      console.error(
        "Registration error:",
        error
      );

      return res.status(500).json({
        message:
          "Registration failed.",
      });
    }
  }
);

/* =========================================================
   LOGIN
========================================================= */

app.post(
  "/api/auth/login",
  authRateLimit,
  async (req, res) => {
    try {
      const {
        user_id,
        password,
      } = req.body;

      const cleanUserId =
        typeof user_id === "string"
          ? user_id.trim()
          : "";

      const cleanPassword =
        typeof password === "string"
          ? password
          : "";

      if (!cleanUserId || !cleanPassword) {
        return res.status(400).json({
          message:
            "User ID and password are required.",
        });
      }

      const [rows] =
        await db.execute(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            password_hash,
            role,
            status
          FROM users
          WHERE user_id = ?
          `,
          [cleanUserId]
        );

      if (rows.length === 0) {
        return res.status(401).json({
          message:
            "Invalid user ID or password.",
        });
      }

      const user = rows[0];

      if (user.status === "disabled") {
        return res.status(403).json({
          message:
            "Your account has been disabled. Please contact an administrator.",
        });
      }

      const passwordMatch =
        await bcrypt.compare(
          cleanPassword,
          user.password_hash
        );

      if (!passwordMatch) {
        return res.status(401).json({
          message:
            "Invalid user ID or password.",
        });
      }

      await db.query(
        `
        UPDATE users
        SET last_login = NOW()
        WHERE id = ?
        `,
        [user.id]
      );

      const token = jwt.sign(
        {
          id: user.id,
          user_id: user.user_id,
          role: user.role,
        },
        process.env.JWT_SECRET,
        {
          expiresIn: "1d",
        }
      );


      setAuthCookie(res, token);

      return res.json({
        message: "Login successful.",
        user: {
          id: user.id,
          user_id: user.user_id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (error) {
      console.error(
        "Login error:",
        error
      );

      return res.status(500).json({
        message: "Login failed.",
      });
    }
  }
);

/* =========================================================
   CURRENT USER
========================================================= */

app.get(
  "/api/auth/me",
  authenticateToken,
  async (req, res) => {
    try {
      const [rows] =
        await db.execute(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            role,
            created_at
          FROM users
          WHERE id = ?
          `,
          [req.user.id]
        );

      if (rows.length === 0) {
        return res.status(404).json({
          message: "User not found.",
        });
      }

      return res.json({
        user: rows[0],
      });
    } catch (error) {
      console.error(
        "Auth me error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to load user.",
      });
    }
  }
);

app.post("/api/auth/logout", (req, res) => {
  // Clear only this tab-host's host-only cookie. Other tabs use different hosts.
  const { maxAge, ...clearOptions } = authCookieOptions;
  res.clearCookie(AUTH_COOKIE_NAME, clearOptions);
  return res.json({ message: "Logged out successfully." });
});

/* =========================================================
   USER - UPDATE OWN PROFILE
   Only user_id, name, and email can be changed here.
========================================================= */

app.put(
  "/api/profile",
  authenticateToken,
  async (req, res) => {
    try {
      const { user_id, name, email } = req.body;
      const cleanUserId = typeof user_id === "string" ? user_id.trim() : "";
      const cleanName = typeof name === "string" ? name.trim() : "";
      const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

      if (!cleanUserId || !cleanName || !cleanEmail) {
        return res.status(400).json({
          message: "User ID, name, and email are required.",
        });
      }

      if (cleanUserId.length > 50) {
        return res.status(400).json({ message: "User ID must be 50 characters or fewer." });
      }

      if (cleanName.length > 100) {
        return res.status(400).json({ message: "Name must be 100 characters or fewer." });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail) || cleanEmail.length > 254) {
        return res.status(400).json({ message: "Please enter a valid email address." });
      }

      const currentUserId = Number(req.user.id);
      const [currentRows] = await db.execute(
        "SELECT id, role FROM users WHERE id = ? LIMIT 1",
        [currentUserId]
      );

      if (currentRows.length === 0) {
        return res.status(404).json({ message: "User account was not found." });
      }

      const [duplicateUserId] = await db.execute(
        "SELECT id FROM users WHERE user_id = ? AND id <> ? LIMIT 1",
        [cleanUserId, currentUserId]
      );
      if (duplicateUserId.length > 0) {
        return res.status(409).json({ message: "That User ID is already in use." });
      }

      const [duplicateEmail] = await db.execute(
        "SELECT id FROM users WHERE email = ? AND id <> ? LIMIT 1",
        [cleanEmail, currentUserId]
      );
      if (duplicateEmail.length > 0) {
        return res.status(409).json({ message: "That email address is already in use." });
      }

      await db.execute(
        "UPDATE users SET user_id = ?, name = ?, email = ? WHERE id = ?",
        [cleanUserId, cleanName, cleanEmail, currentUserId]
      );

      const [updatedRows] = await db.execute(
        "SELECT id, user_id, name, email, role, created_at FROM users WHERE id = ?",
        [currentUserId]
      );

      return res.json({
        message: "Profile updated successfully.",
        user: updatedRows[0],
      });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
          message: "That User ID or email address is already in use.",
        });
      }
      console.error("Update own profile error:", error);
      return res.status(500).json({ message: "Unable to update your profile right now." });
    }
  }
);

/* =========================================================
   SAVE QUIZ RESULT
   STRONGLY VALIDATED
========================================================= */

app.post("/api/results", authenticateToken, async (req, res) => {
  try {
    const topicId = Number(req.body?.topic_id);
    const submittedAnswers = req.body?.answers;
    if (!Number.isInteger(topicId) || topicId <= 0) {
      return res.status(400).json({ message: "A valid quiz topic is required." });
    }
    if (!Array.isArray(submittedAnswers) || submittedAnswers.length < 1 || submittedAnswers.length > 100) {
      return res.status(400).json({ message: "Answers must contain between 1 and 100 questions." });
    }

    const questionIds = submittedAnswers.map((item) => Number(item?.question_id));
    if (questionIds.some((id) => !Number.isInteger(id) || id <= 0) || new Set(questionIds).size !== questionIds.length) {
      return res.status(400).json({ message: "Question IDs are invalid or duplicated." });
    }

    const [topicRows] = await db.execute(
      `SELECT t.id, t.name AS topic_name, c.name AS category_name
       FROM quiz_topics t JOIN quiz_categories c ON c.id = t.category_id
       WHERE t.id = ? LIMIT 1`, [topicId]
    );
    if (!topicRows.length) return res.status(404).json({ message: "The selected quiz no longer exists." });

    const placeholders = questionIds.map(() => "?").join(", ");
    const [questionRows] = await db.execute(
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer
       FROM quiz_questions WHERE topic_id = ? AND status = 'approved' AND id IN (${placeholders})`,
      [topicId, ...questionIds]
    );
    if (questionRows.length !== questionIds.length) {
      return res.status(400).json({ message: "One or more submitted questions do not belong to this quiz." });
    }

    const questionById = new Map(questionRows.map((question) => [Number(question.id), question]));
    let score = 0;
    let wrong = 0;
    let unanswered = 0;
    const quizDetails = submittedAnswers.map((submission) => {
      const question = questionById.get(Number(submission.question_id));
      const options = [question.option_a, question.option_b, question.option_c, question.option_d];
      const userAnswer = submission.userAnswer === undefined || submission.userAnswer === null || submission.userAnswer === ""
        ? null : String(submission.userAnswer).trim();
      if (userAnswer !== null && !options.some((option) => String(option).trim().toLowerCase() === userAnswer.toLowerCase())) {
        throw new Error("An answer does not match one of the available options.");
      }
      const correctAnswer = String(question.correct_answer ?? "").trim();
      const isCorrect = userAnswer !== null && userAnswer.toLowerCase() === correctAnswer.toLowerCase();
      if (userAnswer === null) unanswered += 1;
      else if (isCorrect) score += 1;
      else wrong += 1;
      return { id: Number(question.id), question: question.question_text, options, userAnswer, correctAnswer, isCorrect };
    });

    const totalQuestions = quizDetails.length;
    const percentage = Math.round((score / totalQuestions) * 100);
    const categoryName = topicRows[0].category_name;
    const quizName = topicRows[0].topic_name;
    const displayCategory = `${categoryName} - ${quizName}`;
    const userId = Number(req.user.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({ message: "Invalid authenticated user." });
    }

    const [insertResult] = await db.execute(
      `INSERT INTO quiz_results (user_id, category, score, total_questions, percentage, quiz_details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, displayCategory, score, totalQuestions, percentage, JSON.stringify(quizDetails)]
    );
    const result = {
      category: displayCategory, quiz: quizName, quizName, categoryName, displayCategory,
      total: totalQuestions, total_questions: totalQuestions, correct: score, wrong, unanswered,
      score, percentage, date: new Date().toLocaleString(), quiz_details: quizDetails,
    };
    return res.status(201).json({ message: "Quiz result saved successfully.", resultId: insertResult.insertId, result });
  } catch (error) {
    if (error.message === "An answer does not match one of the available options.") {
      return res.status(400).json({ message: error.message });
    }
    console.error("Save quiz result error:", error);
    return res.status(500).json({ message: "Failed to grade and save your quiz result." });
  }
});

/* =========================================================
   USER'S OWN RESULTS
========================================================= */

app.get(
  "/api/results",
  authenticateToken,
  async (req, res) => {
    try {
      const userId =
        Number(req.user.id);

      const [rows] =
        await db.execute(
          `
          SELECT
            id,
            user_id,
            category,
            score,
            total_questions,
            percentage,
            created_at
          FROM quiz_results
          WHERE user_id = ?
          ORDER BY created_at DESC
          `,
          [userId]
        );

      return res.json(rows);
    } catch (error) {
      console.error(
        "User results error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load quiz history.",
      });
    }
  }
);

/* =========================================================
   USER - SINGLE QUIZ RESULT DETAILS
========================================================= */

app.get(
  "/api/results/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const resultId =
        Number(req.params.id);

      if (
        !Number.isInteger(resultId) ||
        resultId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid result ID.",
        });
      }

      const userId =
        Number(req.user.id);

      const [rows] =
        await db.execute(
          `
          SELECT
            id,
            user_id,
            category,
            score,
            total_questions,
            percentage,
            quiz_details,
            created_at
          FROM quiz_results
          WHERE id = ?
          AND user_id = ?
          `,
          [
            resultId,
            userId,
          ]
        );

      if (rows.length === 0) {
        return res.status(404).json({
          message:
            "Quiz result not found.",
        });
      }

      const result = rows[0];

      let quizDetails = [];

      if (result.quiz_details) {
        try {
          quizDetails =
            typeof result.quiz_details ===
            "string"
              ? JSON.parse(
                  result.quiz_details
                )
              : result.quiz_details;
        } catch (error) {
          console.error(
            "Quiz details JSON parse error:",
            error
          );

          quizDetails = [];
        }
      }

      return res.json({
        result: {
          id: result.id,
          category:
            result.category,
          score: result.score,
          total_questions:
            result.total_questions,
          percentage:
            result.percentage,
          quiz_details:
            quizDetails,
          created_at:
            result.created_at,
        },
      });
    } catch (error) {
      console.error(
        "Get quiz result details error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load quiz result details.",
      });
    }
  }
);

/* =========================================================
   DELETE USER'S OWN RESULTS
========================================================= */

app.delete(
  "/api/results",
  authenticateToken,
  async (req, res) => {
    try {
      const userId =
        Number(req.user.id);

      await db.execute(
        `
        DELETE FROM quiz_results
        WHERE user_id = ?
        `,
        [userId]
      );

      return res.json({
        message:
          "Quiz history deleted successfully.",
      });
    } catch (error) {
      console.error(
        "Delete results error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to delete quiz history.",
      });
    }
  }
);

/* =========================================================
   ADMIN DASHBOARD
========================================================= */

app.get(
  "/api/admin/dashboard",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const [
        [userCount],
        [resultCount],
      ] = await Promise.all([
        db.execute(
          `
          SELECT
            COUNT(*) AS total_users
          FROM users
          WHERE role = 'user'
          `
        ),
        db.execute(
          `
          SELECT
            COUNT(*) AS total_results
          FROM quiz_results
          `
        ),
      ]);

      return res.json({
        total_users:
          Number(
            userCount[0]?.total_users
          ) || 0,

        total_results:
          Number(
            resultCount[0]?.total_results
          ) || 0,
      });
    } catch (error) {
      console.error(
        "Admin dashboard error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load admin dashboard.",
      });
    }
  }
);

/* =========================================================
   ADMIN - ALL QUIZ RESULTS
========================================================= */

app.get(
  "/api/admin/results",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const [rows] =
        await db.execute(
          `
          SELECT
            qr.id,
            qr.user_id AS database_user_id,
            u.user_id AS user_id,
            u.name,
            u.email,
            qr.category,
            qr.score,
            qr.total_questions,
            qr.percentage,
            qr.created_at
          FROM quiz_results qr
          LEFT JOIN users u
            ON qr.user_id = u.id
          ORDER BY qr.created_at DESC
          `
        );

      return res.json({
        results: rows,
      });
    } catch (error) {
      console.error(
        "Admin results error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load admin results.",
      });
    }
  }
);

/* =========================================================
   ADMIN - SINGLE QUIZ RESULT DETAILS
========================================================= */

app.get(
  "/api/admin/results/:id/details",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const resultId =
        Number(req.params.id);

      if (
        !Number.isInteger(resultId) ||
        resultId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid result ID.",
        });
      }

      const [rows] =
        await db.execute(
          `
          SELECT
            qr.id,
            qr.user_id,
            qr.category,
            qr.score,
            qr.total_questions,
            qr.percentage,
            qr.quiz_details,
            qr.created_at,
            u.user_id AS user_id_display,
            u.name,
            u.email
          FROM quiz_results qr
          LEFT JOIN users u
            ON qr.user_id = u.id
          WHERE qr.id = ?
          `,
          [resultId]
        );

      if (rows.length === 0) {
        return res.status(404).json({
          message:
            "Quiz result not found.",
        });
      }

      const result = rows[0];

      let quizDetails = [];

      if (result.quiz_details) {
        try {
          quizDetails =
            typeof result.quiz_details ===
            "string"
              ? JSON.parse(
                  result.quiz_details
                )
              : result.quiz_details;
        } catch (error) {
          console.error(
            "Admin quiz details JSON parse error:",
            error
          );

          quizDetails = [];
        }
      }

      return res.json({
        result: {
          id: result.id,
          user_id:
            result.user_id,
          user_id_display:
            result.user_id_display,
          name: result.name,
          email: result.email,
          category:
            result.category,
          score: result.score,
          total_questions:
            result.total_questions,
          percentage:
            result.percentage,
          quiz_details:
            quizDetails,
          created_at:
            result.created_at,
        },
      });
    } catch (error) {
      console.error(
        "Admin get quiz result details error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load quiz result details.",
      });
    }
  }
);

/* =========================================================
   ADMIN - DELETE SINGLE RESULT
========================================================= */

app.delete(
  "/api/admin/results/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const resultId =
        Number(req.params.id);

      if (
        !Number.isInteger(resultId) ||
        resultId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid result ID.",
        });
      }

      const [result] =
        await db.execute(
          `
          DELETE FROM quiz_results
          WHERE id = ?
          `,
          [resultId]
        );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message:
            "Quiz result not found.",
        });
      }

      return res.json({
        message:
          "Quiz result deleted successfully.",
      });
    } catch (error) {
      console.error(
        "Admin delete result error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to delete quiz result.",
      });
    }
  }
);

/* =========================================================
   ADMIN - DELETE ALL RESULTS
========================================================= */

app.delete(
  "/api/admin/results",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const [result] =
        await db.execute(
          `
          DELETE FROM quiz_results
          `
        );

      return res.json({
        message:
          "All quiz results deleted successfully.",
        deletedCount:
          result.affectedRows,
      });
    } catch (error) {
      console.error(
        "Admin delete all results error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to delete all quiz results.",
      });
    }
  }
);

/* =========================================================
   ADMIN - ALL USERS
========================================================= */

app.get(
  "/api/admin/users",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const [rows] =
        await db.execute(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            role,
            status,
            created_at,
            last_login
          FROM users
          ORDER BY created_at DESC
          `
        );

      return res.json({
        users: rows,
      });
    } catch (error) {
      console.error(
        "Admin users error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load users.",
      });
    }
  }
);

/* =========================================================
   ADMIN - GET SINGLE USER PROFILE
========================================================= */

app.get(
  "/api/admin/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId =
        Number(req.params.id);

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid user ID.",
        });
      }

      const [users] =
        await db.query(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            role,
            status,
            created_at,
            last_login
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (users.length === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      const user = users[0];

      const [quizResults] =
        await db.query(
          `
          SELECT
            COUNT(*) AS totalTests,
            MAX(created_at) AS lastTestTaken
          FROM quiz_results
          WHERE user_id = ?
          `,
          [user.id]
        );

      const [latestQuiz] =
        await db.query(
          `
          SELECT
            category,
            created_at
          FROM quiz_results
          WHERE user_id = ?
          ORDER BY created_at DESC
          LIMIT 1
          `,
          [user.id]
        );

      return res.json({
        user,
        totalTests:
          Number(
            quizResults[0]?.totalTests
          ) || 0,

        lastTestTaken:
          quizResults[0]
            ?.lastTestTaken || null,

        lastTest:
          latestQuiz.length > 0
            ? latestQuiz[0].category
            : null,
      });
    } catch (error) {
      console.error(
        "Get user profile error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to load user profile.",
      });
    }
  }
);

/* =========================================================
   ADMIN - UPDATE USER PROFILE
========================================================= */

app.put(
  "/api/admin/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId =
        Number(req.params.id);

      const {
        user_id,
        name,
        email,
      } = req.body;

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid user ID.",
        });
      }

      if (
        typeof user_id !== "string" ||
        typeof name !== "string" ||
        typeof email !== "string"
      ) {
        return res.status(400).json({
          message:
            "Username, name, and email are required.",
        });
      }

      const cleanUserId =
        user_id.trim();

      const cleanName =
        name.trim();

      const cleanEmail =
        email.trim().toLowerCase();

      if (
        !cleanUserId ||
        !cleanName ||
        !cleanEmail
      ) {
        return res.status(400).json({
          message:
            "Username, name, and email are required.",
        });
      }

      const emailRegex =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(cleanEmail)) {
        return res.status(400).json({
          message:
            "Please enter a valid email address.",
        });
      }

      const [existingUser] =
        await db.query(
          `
          SELECT id, role
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (existingUser.length === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      if (
        existingUser[0].role ===
        "admin"
      ) {
        return res.status(403).json({
          message:
            "Admin accounts cannot be modified from user management.",
        });
      }

      const [duplicateUsername] =
        await db.query(
          `
          SELECT id
          FROM users
          WHERE user_id = ?
          AND id != ?
          `,
          [
            cleanUserId,
            userId,
          ]
        );

      if (
        duplicateUsername.length >
        0
      ) {
        return res.status(409).json({
          message:
            "This username is already in use.",
        });
      }

      const [duplicateEmail] =
        await db.query(
          `
          SELECT id
          FROM users
          WHERE email = ?
          AND id != ?
          `,
          [
            cleanEmail,
            userId,
          ]
        );

      if (
        duplicateEmail.length >
        0
      ) {
        return res.status(409).json({
          message:
            "This email address is already in use.",
        });
      }

      await db.query(
        `
        UPDATE users
        SET
          user_id = ?,
          name = ?,
          email = ?
        WHERE id = ?
        `,
        [
          cleanUserId,
          cleanName,
          cleanEmail,
          userId,
        ]
      );

      const [updatedUsers] =
        await db.query(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            role,
            status,
            created_at,
            last_login
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      return res.json({
        message:
          "User profile updated successfully.",
        user:
          updatedUsers[0],
      });
    } catch (error) {
      console.error(
        "Update user profile error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to update user profile.",
      });
    }
  }
);

/* =========================================================
   ADMIN - RESET USER PASSWORD
========================================================= */

app.put(
  "/api/admin/users/:id/password",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId =
        Number(req.params.id);

      const {
        newPassword,
        confirmPassword,
      } = req.body;

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid user ID.",
        });
      }

      if (
        typeof newPassword !==
          "string" ||
        typeof confirmPassword !==
          "string"
      ) {
        return res.status(400).json({
          message:
            "New password and confirmation are required.",
        });
      }

      if (
        !newPassword ||
        !confirmPassword
      ) {
        return res.status(400).json({
          message:
            "New password and confirmation are required.",
        });
      }

      if (
        newPassword !==
        confirmPassword
      ) {
        return res.status(400).json({
          message:
            "Passwords do not match.",
        });
      }

      if (newPassword.length < 12) {
        return res.status(400).json({
          message:
            "Password must be at least 12 characters long.",
        });
      }

      const [users] =
        await db.query(
          `
          SELECT id, role
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (users.length === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      if (
        users[0].role ===
        "admin"
      ) {
        return res.status(403).json({
          message:
            "Admin passwords cannot be changed from user management.",
        });
      }

      const hashedPassword =
        await bcrypt.hash(
          newPassword,
          10
        );

      await db.query(
        `
        UPDATE users
        SET password_hash = ?
        WHERE id = ?
        `,
        [
          hashedPassword,
          userId,
        ]
      );

      return res.json({
        message:
          "User password updated successfully.",
      });
    } catch (error) {
      console.error(
        "Reset user password error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to reset user password.",
      });
    }
  }
);

/* =========================================================
   ADMIN - ENABLE / DISABLE USER
========================================================= */

app.patch(
  "/api/admin/users/:id/status",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId =
        Number(req.params.id);

      const { status } =
        req.body;

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid user ID.",
        });
      }

      if (
        !["active", "disabled"].includes(
          status
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid account status.",
        });
      }

      const [users] =
        await db.query(
          `
          SELECT id, role
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (users.length === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      if (
        users[0].role ===
        "admin"
      ) {
        return res.status(403).json({
          message:
            "Admin accounts cannot be disabled.",
        });
      }

      await db.query(
        `
        UPDATE users
        SET status = ?
        WHERE id = ?
        `,
        [
          status,
          userId,
        ]
      );

      const [updatedUsers] =
        await db.query(
          `
          SELECT
            id,
            user_id,
            name,
            email,
            role,
            status,
            created_at,
            last_login
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      return res.json({
        message:
          status === "disabled"
            ? "User account disabled successfully."
            : "User account enabled successfully.",

        user:
          updatedUsers[0],
      });
    } catch (error) {
      console.error(
        "Update user status error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to update account status.",
      });
    }
  }
);

/* =========================================================
   ADMIN - DELETE USER
========================================================= */

app.delete(
  "/api/admin/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const userId =
        Number(req.params.id);

      if (
        !Number.isInteger(userId) ||
        userId <= 0
      ) {
        return res.status(400).json({
          message:
            "Invalid user ID.",
        });
      }

      if (
        userId ===
        Number(req.user.id)
      ) {
        return res.status(400).json({
          message:
            "You cannot delete your own admin account.",
        });
      }

      const [users] =
        await db.execute(
          `
          SELECT
            id,
            role
          FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (users.length === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      if (
        users[0].role ===
        "admin"
      ) {
        return res.status(403).json({
          message:
            "Admin accounts cannot be deleted.",
        });
      }

      await db.execute(
        `
        DELETE FROM quiz_results
        WHERE user_id = ?
        `,
        [userId]
      );

      const [result] =
        await db.execute(
          `
          DELETE FROM users
          WHERE id = ?
          `,
          [userId]
        );

      if (result.affectedRows === 0) {
        return res.status(404).json({
          message:
            "User not found.",
        });
      }

      return res.json({
        message:
          "User deleted successfully.",
      });
    } catch (error) {
      console.error(
        "Admin delete user error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to delete user.",
      });
    }
  }
);

/* =========================================================
   GLOBAL ERROR HANDLER
========================================================= */

app.use(
  (error, req, res, next) => {
    console.error(
      "Unhandled server error:",
      error
    );

    if (res.headersSent) {
      return next(error);
    }

    return res.status(500).json({
      message:
        "An unexpected server error occurred.",
    });
  }
);

/* =========================================================
   ADMIN QUESTION CONTENT MANAGEMENT (MYSQL)
   All write operations require a valid admin JWT.
========================================================= */

function validateQuestionPayload(body) {
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const options = Array.isArray(body?.options) ? body.options.map((value) => typeof value === "string" ? value.trim() : "") : [];
  let answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  if (!question) throw new Error("Question text is required.");
  if (options.length !== 4 || options.some((option) => !option)) throw new Error("Exactly four non-empty options are required.");
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) throw new Error("All four options must be different.");
  const answerLabel = answer.match(/^([A-D])\s*[).]?$/i);
  if (answerLabel) {
    const answerIndex = answerLabel[1].toUpperCase().charCodeAt(0) - 65;
    answer = options[answerIndex];
  }
  if (!answer || !options.includes(answer)) throw new Error("Correct answer must exactly match one of the four options.");
  return { question, options, answer };
}

// Ollama models sometimes return an answer label, an index, or an explanation instead of
// the exact option text. Normalize only when the answer identifies one
// unambiguous option; contradictory labels are deliberately rejected.
function validateAIQuestionPayload(body) {
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  let options = Array.isArray(body?.options)
    ? body.options.map((value) => typeof value === "string" ? value.trim() : (value != null ? String(value).trim() : ""))
    : [];
  let rawAnswer = typeof body?.answer === "string"
    ? body.answer.trim()
    : (body?.answer != null ? String(body.answer).trim() : "");

  if (!question) throw new Error("Question text is required.");
  if (options.length !== 4 || options.some((option) => !option)) {
    throw new Error("Exactly four non-empty options are required.");
  }

  // If the model prefixed options with "A) ", "A. ", "1) ", strip the prefix if distinct
  const strippedOptions = options.map((opt) => opt.replace(/^[A-D1-4][).:-]\s+/i, "").trim());
  if (strippedOptions.every(Boolean) && new Set(strippedOptions.map((o) => o.toLowerCase())).size === 4) {
    options = strippedOptions;
  }

  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) {
    throw new Error("All four options must be different.");
  }
  if (!rawAnswer) throw new Error("The generated question has no answer.");

  // 1. Direct case-insensitive match with one of the options
  const exactDirect = options.find((opt) => opt.toLowerCase() === rawAnswer.toLowerCase());
  if (exactDirect) return { question, options, answer: exactDirect };

  // 2. Exact match after stripping outer quotes and punctuation
  const strippedAnswer = rawAnswer.replace(/^["'`\s([{]+|["'`\s.,;)\]}]+$/g, "").trim();
  const exactStripped = options.find((opt) => opt.toLowerCase() === strippedAnswer.toLowerCase());
  if (exactStripped) return { question, options, answer: exactStripped };

  // 3. Single letter label: A, B, C, D (e.g. "A", "Option A", "Choice B", "(C)", "[D]", "A.")
  const letterLabel = rawAnswer.match(/^\s*(?:option|choice)?\s*[([]?([A-D])[)\].:]?\s*$/i);
  if (letterLabel) {
    const idx = letterLabel[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < 4) {
      return { question, options, answer: options[idx] };
    }
  }

  // 4. Numeric index: 1, 2, 3, 4 (e.g. "1", "Option 1", "Choice 2", "(3)")
  const numLabel = rawAnswer.match(/^\s*(?:option|choice)?\s*[([]?([1-4])[)\].:]?\s*$/i);
  if (numLabel) {
    const idx = parseInt(numLabel[1], 10) - 1;
    if (idx >= 0 && idx < 4) {
      return { question, options, answer: options[idx] };
    }
  }

  // 5. Letter prefix followed by text (e.g. "A) Hyper Text Markup Language", "Option B: Cascading...")
  const prefixAndText = rawAnswer.match(/^\s*(?:option|choice)?\s*[([]?([A-D])[)\].:-]\s*(.+)$/i);
  if (prefixAndText) {
    const labelIdx = prefixAndText[1].toUpperCase().charCodeAt(0) - 65;
    const remainder = prefixAndText[2].trim().toLowerCase();
    const matchedOption = options.find((opt) => opt.toLowerCase() === remainder);
    if (matchedOption) {
      return { question, options, answer: matchedOption };
    }
    if (labelIdx >= 0 && labelIdx < 4) {
      return { question, options, answer: options[labelIdx] };
    }
  }

  // 6. Explanatory text containing option labels (e.g. "The correct answer is Option B")
  const answerLabels = new Set();
  const labelPatterns = [
    /\bcorrect\s+answer\s*(?:is|:|=)?\s*(?:option|choice)?\s*([A-D])\b/gi,
    /\bthe\s+answer\s*(?:is|:|=)\s*(?:option|choice)?\s*([A-D])\b/gi,
    /\banswer\s*(?:is|:|=)\s*(?:option|choice)?\s*([A-D])\b/gi,
    /^\s*option\s+([A-D])\b/gi
  ];
  for (const pattern of labelPatterns) {
    for (const match of rawAnswer.matchAll(pattern)) answerLabels.add(match[1].toUpperCase());
  }
  if (answerLabels.size === 1) {
    const label = [...answerLabels][0];
    return { question, options, answer: options[label.charCodeAt(0) - 65] };
  }
  if (answerLabels.size > 1) {
    throw new Error("The generated answer mentions conflicting option labels.");
  }

  // 7. Explanatory text that uniquely contains the exact text of one option
  const normalizedAnswer = rawAnswer.toLowerCase().replace(/\s+/g, " ").trim();
  const containedOptions = options.filter((option) => {
    const normalizedOption = option.toLowerCase().replace(/\s+/g, " ").trim();
    return normalizedOption.length > 2 && normalizedAnswer.includes(normalizedOption);
  });
  if (containedOptions.length === 1) {
    return { question, options, answer: containedOptions[0] };
  }

  throw new Error("Correct answer does not clearly identify exactly one of the four options.");
}

function isQuestionComplete(question) {
  const text = question.toLowerCase();

  const requiresCode = [
    "following code",
    "code snippet",
    "code below",
    "execute the following",
    "after executing",
    "value of the variable",
    "output of the code"
  ];

  const refersToMissingCode = requiresCode.some((phrase) =>
    text.includes(phrase)
  );

  if (refersToMissingCode) {
    const hasCode = /```|`[^`]+`|(?:print|def|for|while|if)\s*[\w(]/i.test(question);

    if (!hasCode) return false;
  }

  return true;
}

app.post("/api/admin/categories", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ message: "Category name is required." });
    if (name.length > 100) return res.status(400).json({ message: "Category name must be 100 characters or less." });
    const [existing] = await db.execute("SELECT id FROM quiz_categories WHERE LOWER(name) = LOWER(?)", [name]);
    if (existing.length) return res.status(409).json({ message: "A category with this name already exists." });
    const [result] = await db.execute("INSERT INTO quiz_categories (name) VALUES (?)", [name]);
    return res.status(201).json({ id: result.insertId, name });
  } catch (error) {
    console.error("Create category error:", error);
    return res.status(500).json({ message: "Failed to create category." });
  }
});

app.put("/api/admin/categories/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!Number.isInteger(id) || id < 1 || !name) return res.status(400).json({ message: "A valid category ID and name are required." });
    if (name.length > 100) return res.status(400).json({ message: "Category name must be 100 characters or less." });
    const [existing] = await db.execute("SELECT id FROM quiz_categories WHERE LOWER(name) = LOWER(?) AND id <> ?", [name, id]);
    if (existing.length) return res.status(409).json({ message: "A category with this name already exists." });
    const [found] = await db.execute("SELECT id FROM quiz_categories WHERE id = ?", [id]);
    if (!found.length) return res.status(404).json({ message: "Category not found." });
    await db.execute("UPDATE quiz_categories SET name = ? WHERE id = ?", [name, id]);
    return res.json({ id, name });
  } catch (error) {
    console.error("Update category error:", error);
    return res.status(500).json({ message: "Failed to update category." });
  }
});

app.delete("/api/admin/categories/:id", authenticateToken, requireAdmin, async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid category ID." });
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [topics] = await connection.execute("SELECT id FROM quiz_topics WHERE category_id = ?", [id]);
    for (const topic of topics) await connection.execute("DELETE FROM quiz_questions WHERE topic_id = ?", [topic.id]);
    await connection.execute("DELETE FROM quiz_topics WHERE category_id = ?", [id]);
    const [result] = await connection.execute("DELETE FROM quiz_categories WHERE id = ?", [id]);
    if (!result.affectedRows) { await connection.rollback(); return res.status(404).json({ message: "Category not found." }); }
    await connection.commit();
    return res.json({ message: "Category and its topics/questions deleted." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Delete category error:", error);
    return res.status(500).json({ message: "Failed to delete category." });
  } finally { if (connection) connection.release(); }
});

app.post("/api/admin/topics", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const categoryId = Number(req.body?.category_id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!Number.isInteger(categoryId) || categoryId < 1 || !name) return res.status(400).json({ message: "Category and topic name are required." });
    if (name.length > 100) return res.status(400).json({ message: "Topic name must be 100 characters or less." });
    const [category] = await db.execute("SELECT id FROM quiz_categories WHERE id = ?", [categoryId]);
    if (!category.length) return res.status(404).json({ message: "Category not found." });
    const [existing] = await db.execute("SELECT id FROM quiz_topics WHERE category_id = ? AND LOWER(name) = LOWER(?)", [categoryId, name]);
    if (existing.length) return res.status(409).json({ message: "A topic with this name already exists in this category." });
    const [result] = await db.execute("INSERT INTO quiz_topics (category_id, name) VALUES (?, ?)", [categoryId, name]);
    return res.status(201).json({ id: result.insertId, category_id: categoryId, name });
  } catch (error) { console.error("Create topic error:", error); return res.status(500).json({ message: "Failed to create topic." }); }
});

app.put("/api/admin/topics/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!Number.isInteger(id) || id < 1 || !name) return res.status(400).json({ message: "A valid topic ID and name are required." });
    if (name.length > 100) return res.status(400).json({ message: "Topic name must be 100 characters or less." });
    const [topics] = await db.execute("SELECT id, category_id FROM quiz_topics WHERE id = ?", [id]);
    if (!topics.length) return res.status(404).json({ message: "Topic not found." });
    const [existing] = await db.execute("SELECT id FROM quiz_topics WHERE category_id = ? AND LOWER(name) = LOWER(?) AND id <> ?", [topics[0].category_id, name, id]);
    if (existing.length) return res.status(409).json({ message: "A topic with this name already exists in this category." });
    await db.execute("UPDATE quiz_topics SET name = ? WHERE id = ?", [name, id]);
    return res.json({ id, category_id: topics[0].category_id, name });
  } catch (error) { console.error("Update topic error:", error); return res.status(500).json({ message: "Failed to update topic." }); }
});

app.delete("/api/admin/topics/:id", authenticateToken, requireAdmin, async (req, res) => {
  let connection;
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid topic ID." });
    connection = await db.getConnection();
    await connection.beginTransaction();
    await connection.execute("DELETE FROM quiz_questions WHERE topic_id = ?", [id]);
    const [result] = await connection.execute("DELETE FROM quiz_topics WHERE id = ?", [id]);
    if (!result.affectedRows) { await connection.rollback(); return res.status(404).json({ message: "Topic not found." }); }
    await connection.commit();
    return res.json({ message: "Topic and its questions deleted." });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Delete topic error:", error);
    return res.status(500).json({ message: "Failed to delete topic." });
  } finally { if (connection) connection.release(); }
});

app.post("/api/admin/questions", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const topicId = Number(req.body?.topic_id);
    if (!Number.isInteger(topicId) || topicId < 1) return res.status(400).json({ message: "A valid quiz/topic is required." });
    const question = validateQuestionPayload(req.body);
    const difficulty = ["easy", "medium", "hard"].includes(String(req.body?.difficulty).toLowerCase()) ? String(req.body.difficulty).toLowerCase() : "medium";
    const [topic] = await db.execute("SELECT id FROM quiz_topics WHERE id = ?", [topicId]);
    if (!topic.length) return res.status(404).json({ message: "Quiz/topic not found." });
    const [result] = await db.execute(
      "INSERT INTO quiz_questions (topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty, source, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual', 'approved')",
      [topicId, question.question, ...question.options, question.answer, difficulty]
    );
    return res.status(201).json({ id: result.insertId, ...question, difficulty });
  } catch (error) {
    if (error.message && !error.code) return res.status(400).json({ message: error.message });
    console.error("Create question error:", error);
    return res.status(500).json({ message: "Failed to create question." });
  }
});

app.put("/api/admin/questions/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid question ID." });
    const question = validateQuestionPayload(req.body);
    const [existing] = await db.execute("SELECT difficulty FROM quiz_questions WHERE id = ?", [id]);
    if (!existing.length) return res.status(404).json({ message: "Question not found." });
    // Keep the stored difficulty unless a valid new one was sent.
    const requested = String(req.body?.difficulty || "").toLowerCase();
    const difficulty = ["easy", "medium", "hard"].includes(requested) ? requested : (existing[0].difficulty || "medium");
    await db.execute(
      "UPDATE quiz_questions SET question_text = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, correct_answer = ?, difficulty = ? WHERE id = ?",
      [question.question, ...question.options, question.answer, difficulty, id]
    );
    return res.json({ id, ...question, difficulty });
  } catch (error) {
    if (error.message && !error.code) return res.status(400).json({ message: error.message });
    console.error("Update question error:", error);
    return res.status(500).json({ message: "Failed to update question." });
  }
});

app.delete("/api/admin/questions/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ message: "Invalid question ID." });
    const [result] = await db.execute("DELETE FROM quiz_questions WHERE id = ?", [id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Question not found." });
    return res.json({ message: "Question deleted." });
  } catch (error) { console.error("Delete question error:", error); return res.status(500).json({ message: "Failed to delete question." }); }
});

app.post("/api/admin/question-content/import", authenticateToken, requireAdmin, async (req, res) => {
  const content = req.body?.content;
  if (!content || typeof content !== "object" || Array.isArray(content)) {
    return res.status(400).json({ message: "A valid category/quiz/question content object is required." });
  }
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const [existing] = await connection.execute("SELECT id FROM quiz_categories LIMIT 1");
    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({ message: "Database already contains categories; legacy import was skipped to prevent duplicates." });
    }
    let importedCategories = 0;
    let importedTopics = 0;
    let importedQuestions = 0;
    for (const [categoryName, topicMap] of Object.entries(content)) {
      const cleanCategory = typeof categoryName === "string" ? categoryName.trim() : "";
      if (!cleanCategory || !topicMap || typeof topicMap !== "object" || Array.isArray(topicMap)) throw new Error("Invalid category or topic data in legacy content.");
      const [categoryResult] = await connection.execute("INSERT INTO quiz_categories (name) VALUES (?)", [cleanCategory]);
      importedCategories++;
      for (const [topicName, questions] of Object.entries(topicMap)) {
        const cleanTopic = typeof topicName === "string" ? topicName.trim() : "";
        if (!cleanTopic || !Array.isArray(questions)) throw new Error(`Invalid topic data for category ${cleanCategory}.`);
        const [topicResult] = await connection.execute("INSERT INTO quiz_topics (category_id, name) VALUES (?, ?)", [categoryResult.insertId, cleanTopic]);
        importedTopics++;
        for (const item of questions) {
          const validated = validateQuestionPayload(item);
          await connection.execute(
            "INSERT INTO quiz_questions (topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer, source, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'manual', 'approved')",
            [topicResult.insertId, validated.question, ...validated.options, validated.answer]
          );
          importedQuestions++;
        }
      }
    }
    await connection.commit();
    return res.status(201).json({ message: "Legacy question content imported into MySQL.", importedCategories, importedTopics, importedQuestions });
  } catch (error) {
    if (connection) await connection.rollback();
    console.error("Legacy question content import error:", error);
    return res.status(400).json({ message: error.message || "Failed to import legacy question content." });
  } finally { if (connection) connection.release(); }
});

app.get("/api/categories", async (req, res) => {
  try {
    const [categories] = await db.execute(
      "SELECT id, name FROM quiz_categories ORDER BY id"
    );

    res.json(categories);
  } catch (error) {
    console.error("Fetch categories error:", error);
    res.status(500).json({ message: "Failed to fetch categories" });
  }
});

app.get("/api/topics/:categoryId", async (req, res) => {
  try {
    const [topics] = await db.execute(
      `SELECT id, name
       FROM quiz_topics
       WHERE category_id = ?
       ORDER BY id`,
      [req.params.categoryId]
    );

    res.json(topics);
  } catch (error) {
    console.error("Fetch topics error:", error);
    res.status(500).json({ message: "Failed to fetch topics" });
  }
});

app.get("/api/questions/:topicId", async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ message: "Invalid topic ID." });
    const [questions] = await db.execute(
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d, difficulty
       FROM quiz_questions WHERE topic_id = ? AND status = 'approved' ORDER BY id`, [topicId]
    );
    return res.json(questions.map((q) => ({
      id: q.id, topic_id: q.topic_id, question: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d], difficulty: q.difficulty || "medium",
    })));
  } catch (error) {
    console.error("Fetch questions error:", error);
    return res.status(500).json({ message: "Failed to fetch questions" });
  }
});

// Local Ollama question generation. Generated questions are inserted into the shared
// question bank as pending AI questions and require admin approval before quiz use.
app.post("/api/admin/ai/generate-questions", authenticateToken, requireAdmin, async (req, res) => {
  const topicId = Number(req.body?.topic_id);
  const difficulty = String(req.body?.difficulty || "medium").toLowerCase();
  const count = Number(req.body?.count ?? 1);
  if (!Number.isInteger(topicId) || topicId < 1) {
    return res.status(400).json({ message: "A valid topic_id is required." });
  }
  if (!["easy", "medium", "hard"].includes(difficulty)) {
    return res.status(400).json({ message: "Difficulty must be easy, medium, or hard." });
  }
  if (!Number.isInteger(count) || count < 1 || count > 10) {
    return res.status(400).json({ message: "Generate between 1 and 10 questions per request." });
  }

  try {
    const [topics] = await db.execute(
      `SELECT t.id, t.name AS topic_name, c.name AS category_name
       FROM quiz_topics t JOIN quiz_categories c ON c.id = t.category_id
       WHERE t.id = ? LIMIT 1`,
      [topicId]
    );
    if (!topics.length) return res.status(404).json({ message: "Quiz topic not found." });

    const topic = topics[0];
    const ollamaUrl = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
    const model = process.env.OLLAMA_MODEL || "qwen2.5:1.5b";

    // Deduplication tracker: initialize with any questions already waiting in the admin's review queue
    const incomingExisting = Array.isArray(req.body?.existing_questions) ? req.body.existing_questions : [];
    const seenQuestionTexts = new Set(
      incomingExisting
        .filter((q) => typeof q === "string" && q.trim())
        .map((q) => q.toLowerCase().replace(/\s+/g, " ").trim())
    );

    const validatedQuestions = [];
    let totalRejected = 0;
    let duplicatesSkipped = 0;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts && validatedQuestions.length < count; attempt++) {
      const needed = count - validatedQuestions.length;
      // Request needed count (with a minimum of 2 on retry to give the model room for valid options)
      const batchCount = Math.min(10, Math.max(needed, attempt === 1 ? count : Math.min(count, needed + 1)));

      const prompt = `You are a quiz question generator. Create exactly ${batchCount} original ${difficulty}-difficulty multiple-choice question(s).

Category: ${topic.category_name}
Topic: ${topic.topic_name}

Rules:
1. Provide exactly four distinct, non-empty options. Do not add A), B), C), or D) inside the option text.
2. In the "answer" field, specify ONLY the letter corresponding to the correct option: "A", "B", "C", or "D".
   - "A" means the 1st option in the array.
   - "B" means the 2nd option in the array.
   - "C" means the 3rd option in the array.
   - "D" means the 4th option in the array.
   The "answer" field is MANDATORY. Never leave it blank.
3. Every question must be self-contained, factual, and accurate. Do not ask for code execution unless the full snippet is inside the question.

Return ONLY a JSON object with this exact structure and no extra commentary:
{
  "questions": [
    {
      "question": "Which HTML tag is used to create a hyperlink?",
      "options": ["<link>", "<a>", "<href>", "<url>"],
      "answer": "B",
      "difficulty": "${difficulty}"
    }
  ]
}
Return exactly ${batchCount} question(s) in the "questions" array.`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 180000);
      let ollamaResponse;
      try {
        ollamaResponse = await fetch(`${ollamaUrl}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            prompt,
            stream: false,
            format: "json",
            keep_alive: "10m",
            options: {
              temperature: 0.3,
              top_p: 0.85,
              repeat_penalty: 1.05,
              num_predict: Math.min(6000, Math.max(800, 500 * batchCount))
            }
          }),
          signal: controller.signal
        });
      } finally {
        clearTimeout(timeout);
      }

      if (!ollamaResponse.ok) {
        const detail = await ollamaResponse.text().catch(() => "");
        console.error(`Ollama generation HTTP error on attempt ${attempt}:`, ollamaResponse.status, detail);
        if (attempt === maxAttempts && validatedQuestions.length === 0) {
          const repeatLimit = detail.toLowerCase().includes("token repeat limit");
          return res.status(502).json({
            message: repeatLimit
              ? "The Ollama model stopped because it repeated tokens. Try generating fewer questions."
              : "Ollama could not generate questions. Check the backend terminal for details."
          });
        }
        continue;
      }

      const ollamaData = await ollamaResponse.json();
      let generated;
      try {
        generated = JSON.parse(ollamaData.response || "{}");
      } catch (error) {
        console.error(`Attempt ${attempt}: Ollama returned invalid JSON:`, error.message);
        continue;
      }

      if (!Array.isArray(generated?.questions)) {
        console.warn(`Attempt ${attempt}: Ollama response did not contain a questions array.`);
        continue;
      }

      console.log(`Ollama generated ${generated.questions.length} item(s) on attempt ${attempt}; ${needed} needed.`);

      for (const [index, item] of generated.questions.entries()) {
        if (validatedQuestions.length >= count) break;
        try {
          const clean = validateAIQuestionPayload(item);

          if (!isQuestionComplete(clean.question)) {
            console.warn(`Attempt ${attempt}, item ${index + 1}: rejected incomplete code example.`);
            totalRejected++;
            continue;
          }

          const normalizedQuestion = clean.question
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

          if (seenQuestionTexts.has(normalizedQuestion)) {
            console.warn(`Attempt ${attempt}, item ${index + 1}: skipped duplicate question in batch/review queue.`);
            duplicatesSkipped++;
            continue;
          }

          const [existingDb] = await db.execute(
            "SELECT id FROM quiz_questions WHERE topic_id = ? AND LOWER(question_text) = LOWER(?) LIMIT 1",
            [topicId, clean.question]
          );
          if (existingDb.length) {
            console.warn(`Attempt ${attempt}, item ${index + 1}: skipped duplicate with existing database question.`);
            duplicatesSkipped++;
            seenQuestionTexts.add(normalizedQuestion);
            continue;
          }

          seenQuestionTexts.add(normalizedQuestion);
          validatedQuestions.push({ ...clean, difficulty });
        } catch (error) {
          console.warn(`Attempt ${attempt}, item ${index + 1}: rejected - ${error.message}`);
          totalRejected++;
        }
      }
    }

    if (validatedQuestions.length === 0) {
      console.error(`None of the generated questions passed validation across attempts.`);
      return res.status(502).json({
        message: `None of the generated questions passed validation. Check backend terminal for details and try again.`
      });
    }

    const reviewQuestions = validatedQuestions.map((item, idx) => ({
      temp_id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      ...item,
      topic_id: topicId,
      topic: topic.topic_name,
      category: topic.category_name,
      source: "ai"
    }));

    return res.status(201).json({
      topic_id: topicId,
      topic: topic.topic_name,
      category: topic.category_name,
      model,
      saved: false,
      requested: count,
      generated: reviewQuestions.length,
      rejected: totalRejected,
      added_to_review: reviewQuestions.length,
      duplicates_skipped: duplicatesSkipped,
      message: reviewQuestions.length === count
        ? `${reviewQuestions.length} AI question(s) added to your temporary review queue. They will be saved to MySQL only when approved.`
        : `${reviewQuestions.length} of ${count} requested AI question(s) validated and added to your temporary review queue.`,
      questions: reviewQuestions
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      return res.status(504).json({ message: "Ollama took too long to respond. Try again." });
    }
    if (error?.cause?.code === "ECONNREFUSED" || error?.code === "ECONNREFUSED") {
      return res.status(503).json({ message: "Ollama is not running. Start Ollama and try again." });
    }
    console.error("AI question generation error:", error);
    return res.status(500).json({ message: "Unable to generate AI questions right now. Check the backend terminal for details." });
  }
});


// Approved AI questions are inserted directly into the main question bank.
// Unapproved questions remain only in the admin browser's sessionStorage queue.
app.post("/api/admin/ai/approve-questions", authenticateToken, requireAdmin, async (req, res) => {
  const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
  if (!questions.length || questions.length > 100) {
    return res.status(400).json({ message: "Provide between 1 and 100 questions to approve." });
  }
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const approved = [];
    for (const item of questions) {
      const clean = validateQuestionPayload(item);
      const topicId = Number(item.topic_id);
      if (!Number.isInteger(topicId) || topicId < 1) throw new Error("A valid topic is required for every question.");
      const difficulty = String(item.difficulty || "medium").toLowerCase();
      if (!["easy", "medium", "hard"].includes(difficulty)) throw new Error("Invalid question difficulty.");
      const [topics] = await connection.execute("SELECT id FROM quiz_topics WHERE id = ? LIMIT 1", [topicId]);
      if (!topics.length) throw new Error("A question topic no longer exists.");
      const [existing] = await connection.execute(
        "SELECT id FROM quiz_questions WHERE topic_id = ? AND LOWER(question_text) = LOWER(?) LIMIT 1",
        [topicId, clean.question]
      );
      if (existing.length) continue;
      const [inserted] = await connection.execute(
        `INSERT INTO quiz_questions
          (topic_id, question_text, option_a, option_b, option_c, option_d,
           correct_answer, difficulty, source, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ai', 'approved')`,
        [topicId, clean.question, ...clean.options, clean.answer, difficulty]
      );
      approved.push(inserted.insertId);
    }
    await connection.commit();
    return res.json({ approved: approved.length, ids: approved, message: `${approved.length} question(s) approved and added to the question bank.` });
  } catch (error) {
    await connection.rollback();
    return res.status(400).json({ message: error.message || "Failed to approve AI questions." });
  } finally {
    connection.release();
  }
});

// Adaptive question selection: uses the learner's recent results for this exact topic.
app.get("/api/adaptive-questions/:topicId", authenticateToken, async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ message: "Invalid topic ID." });
    const [topics] = await db.execute(
      `SELECT t.id, t.name AS topic_name, c.name AS category_name
       FROM quiz_topics t JOIN quiz_categories c ON c.id = t.category_id WHERE t.id = ? LIMIT 1`, [topicId]
    );
    if (!topics.length) return res.status(404).json({ message: "Quiz topic not found." });
    const displayCategory = `${topics[0].category_name} - ${topics[0].topic_name}`;
    const [history] = await db.execute(
      `SELECT percentage FROM quiz_results WHERE user_id = ? AND category = ? ORDER BY created_at DESC, id DESC LIMIT 5`,
      [Number(req.user.id), displayCategory]
    );
    const average = history.length ? history.reduce((sum, row) => sum + Number(row.percentage || 0), 0) / history.length : null;
    let target;
    if (average === null) target = { easy: 3, medium: 5, hard: 2, level: "medium" };
    else if (average < 40) target = { easy: 7, medium: 3, hard: 0, level: "easy" };
    else if (average < 70) target = { easy: 3, medium: 5, hard: 2, level: "medium" };
    else if (average < 85) target = { easy: 1, medium: 5, hard: 4, level: "challenging" };
    else target = { easy: 0, medium: 3, hard: 7, level: "hard" };
    const [rows] = await db.execute(
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d, difficulty
       FROM quiz_questions WHERE topic_id = ? AND status = 'approved' ORDER BY id`, [topicId]
    );
    const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);
    const buckets = { easy: [], medium: [], hard: [] };
    for (const row of rows) buckets[buckets[row.difficulty] ? row.difficulty : "medium"].push(row);
    let selected = [];
    for (const level of ["easy", "medium", "hard"]) selected.push(...shuffle(buckets[level]).slice(0, target[level]));
    if (selected.length < Math.min(10, rows.length)) {
      const used = new Set(selected.map((q) => Number(q.id)));
      selected.push(...shuffle(rows.filter((q) => !used.has(Number(q.id)))).slice(0, Math.min(10, rows.length) - selected.length));
    }
    selected = shuffle(selected).slice(0, 10);
    return res.json({
      questions: selected.map((q) => ({ id: q.id, topic_id: q.topic_id, question: q.question_text, options: [q.option_a, q.option_b, q.option_c, q.option_d], difficulty: q.difficulty || "medium" })),
      adaptation: { level: target.level, previousAverage: average === null ? null : Number(average.toFixed(1)), attemptsConsidered: history.length }
    });
  } catch (error) {
    console.error("Adaptive question selection error:", error);
    return res.status(500).json({ message: "Unable to select adaptive quiz questions." });
  }
});

app.get("/api/admin/questions/topic/:topicId", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ message: "Invalid topic ID." });
    const [questions] = await db.execute(
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer, difficulty, source, status
       FROM quiz_questions WHERE topic_id = ? AND status = 'approved' ORDER BY id`, [topicId]
    );
    return res.json(questions.map((q) => ({
      id: q.id, topic_id: q.topic_id, question: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d], answer: q.correct_answer,
      difficulty: q.difficulty || "medium", source: q.source || "manual", status: q.status || "approved",
    })));
  } catch (error) {
    console.error("Fetch admin questions error:", error);
    return res.status(500).json({ message: "Failed to fetch question management content." });
  }
});


async function ensureQuestionWorkflowColumns() {
  const [columns] = await db.execute(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'quiz_questions'
       AND COLUMN_NAME IN ('source', 'status')`
  );
  const existing = new Set(columns.map((column) => column.COLUMN_NAME));
  if (!existing.has("source")) {
    await db.execute("ALTER TABLE quiz_questions ADD COLUMN source VARCHAR(20) NOT NULL DEFAULT 'manual'");
    console.log("Added quiz_questions.source column.");
  }
  if (!existing.has("status")) {
    await db.execute("ALTER TABLE quiz_questions ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'approved'");
    console.log("Added quiz_questions.status column. Existing questions remain approved.");
  }
}

/* =========================================================
   START SERVER
========================================================= */

async function startServer() {
  try {
    await testDatabase();
    await ensureQuestionWorkflowColumns();
    app.listen(PORT, () => console.log(`QuizPro backend running on port ${PORT}`));
  } catch (error) {
    console.error("MySQL startup check failed. QuizPro backend will not start:", error.message);
    await db.end().catch(() => {});
    process.exitCode = 1;
  }
}

startServer();