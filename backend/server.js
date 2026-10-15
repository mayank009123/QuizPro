import process from "node:process";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
if (process.env.NODE_ENV !== "production") {
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://127.0.0.1:5173");
}
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by QuizPro CORS policy."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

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


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,
  ssl: {
    ca: fs.readFileSync(path.join(__dirname, "ca.pem"), "utf8"),
    rejectUnauthorized: true,
  },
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
   JWT AUTHENTICATION
========================================================= */

async function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ message: "Authorization token is required." });
  }
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return res.status(401).json({ message: "Invalid authorization format." });
  }

  try {
    const decoded = jwt.verify(parts[1], process.env.JWT_SECRET);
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

      return res.status(201).json({
        message:
          "Registration successful.",
        token,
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

      return res.json({
        message: "Login successful.",
        token,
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
       FROM quiz_questions WHERE topic_id = ? AND id IN (${placeholders})`,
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
  const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  if (!question) throw new Error("Question text is required.");
  if (options.length !== 4 || options.some((option) => !option)) throw new Error("Exactly four non-empty options are required.");
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) throw new Error("All four options must be different.");
  if (!answer || !options.includes(answer)) throw new Error("Correct answer must exactly match one of the four options.");
  return { question, options, answer };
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
    const [topic] = await db.execute("SELECT id FROM quiz_topics WHERE id = ?", [topicId]);
    if (!topic.length) return res.status(404).json({ message: "Quiz/topic not found." });
    const [result] = await db.execute(
      "INSERT INTO quiz_questions (topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [topicId, question.question, ...question.options, question.answer]
    );
    return res.status(201).json({ id: result.insertId, ...question });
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
    const [result] = await db.execute(
      "UPDATE quiz_questions SET question_text = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?, correct_answer = ? WHERE id = ?",
      [question.question, ...question.options, question.answer, id]
    );
    if (!result.affectedRows) {
      const [found] = await db.execute("SELECT id FROM quiz_questions WHERE id = ?", [id]);
      if (!found.length) return res.status(404).json({ message: "Question not found." });
    }
    return res.json({ id, ...question });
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
            "INSERT INTO quiz_questions (topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer) VALUES (?, ?, ?, ?, ?, ?, ?)",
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
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d
       FROM quiz_questions WHERE topic_id = ? ORDER BY id`, [topicId]
    );
    return res.json(questions.map((q) => ({
      id: q.id, topic_id: q.topic_id, question: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d],
    })));
  } catch (error) {
    console.error("Fetch questions error:", error);
    return res.status(500).json({ message: "Failed to fetch questions" });
  }
});

app.get("/api/admin/questions/topic/:topicId", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const topicId = Number(req.params.topicId);
    if (!Number.isInteger(topicId) || topicId <= 0) return res.status(400).json({ message: "Invalid topic ID." });
    const [questions] = await db.execute(
      `SELECT id, topic_id, question_text, option_a, option_b, option_c, option_d, correct_answer
       FROM quiz_questions WHERE topic_id = ? ORDER BY id`, [topicId]
    );
    return res.json(questions.map((q) => ({
      id: q.id, topic_id: q.topic_id, question: q.question_text,
      options: [q.option_a, q.option_b, q.option_c, q.option_d], answer: q.correct_answer,
    })));
  } catch (error) {
    console.error("Fetch admin questions error:", error);
    return res.status(500).json({ message: "Failed to fetch question management content." });
  }
});

/* =========================================================
   START SERVER
========================================================= */

async function startServer() {
  try {
    await testDatabase();
    app.listen(PORT, () => console.log(`QuizPro backend running on port ${PORT}`));
  } catch (error) {
    console.error("MySQL startup check failed. QuizPro backend will not start:", error.message);
    await db.end().catch(() => {});
    process.exitCode = 1;
  }
}

startServer();