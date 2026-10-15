
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import { createServer } from "vite";

const backendDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(backendDir, "..");

dotenv.config({ path: path.join(backendDir, ".env") });

async function importQuestions() {
  let connection;
  let vite;

  try {
    // Connect to the existing MySQL database.
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: Number(process.env.DB_PORT || 3306),
    });

    console.log("Connected to MySQL.");

    // Load the frontend question bank using Vite.
    vite = await createServer({
      root: projectRoot,
      server: { middlewareMode: true },
      appType: "custom",
    });

    const module = await vite.ssrLoadModule(
      "/src/data/questions.js"
    );

    const quizzes = module.quizzes;

    if (!quizzes || typeof quizzes !== "object") {
      throw new Error(
        "Could not find the quizzes export in src/data/questions.js"
      );
    }

    // Validate the entire question bank before inserting anything.
    const categories = Object.entries(quizzes);

    if (categories.length === 0) {
      throw new Error("No categories were found.");
    }

    for (const [categoryName, topics] of categories) {
      if (!categoryName.trim() || !topics || typeof topics !== "object") {
        throw new Error(`Invalid category: ${categoryName}`);
      }

      for (const [topicName, questions] of Object.entries(topics)) {
        if (!topicName.trim() || !Array.isArray(questions)) {
          throw new Error(`Invalid topic: ${topicName}`);
        }

        for (const q of questions) {
          if (
            !q.question ||
            !Array.isArray(q.options) ||
            q.options.length !== 4 ||
            q.options.some(
              (option) =>
                typeof option !== "string" || !option.trim()
            ) ||
            typeof q.answer !== "string" ||
            !q.options.includes(q.answer)
          ) {
            throw new Error(
              `Invalid question in "${categoryName}" → "${topicName}": ${q.question || "missing question text"}`
            );
          }
        }
      }
    }

    await connection.beginTransaction();

    // Safety check: do not duplicate or overwrite existing data.
    const [categoryCount] = await connection.query(
      "SELECT COUNT(*) AS total FROM quiz_categories"
    );
    const [topicCount] = await connection.query(
      "SELECT COUNT(*) AS total FROM quiz_topics"
    );
    const [questionCount] = await connection.query(
      "SELECT COUNT(*) AS total FROM quiz_questions"
    );

    if (
      Number(categoryCount[0].total) !== 0 ||
      Number(topicCount[0].total) !== 0 ||
      Number(questionCount[0].total) !== 0
    ) {
      throw new Error(
        "Import stopped because one or more tables already contain data. No existing records will be overwritten."
      );
    }

    let totalTopics = 0;
    let totalQuestions = 0;

    for (const [categoryName, topics] of categories) {
      const [categoryResult] = await connection.execute(
        "INSERT INTO quiz_categories (name) VALUES (?)",
        [categoryName]
      );

      const categoryId = categoryResult.insertId;

      for (const [topicName, questions] of Object.entries(topics)) {
        const [topicResult] = await connection.execute(
          "INSERT INTO quiz_topics (category_id, name) VALUES (?, ?)",
          [categoryId, topicName]
        );

        const topicId = topicResult.insertId;
        totalTopics++;

        for (const q of questions) {
          await connection.execute(
            `INSERT INTO quiz_questions
              (topic_id, question_text, option_a, option_b,
               option_c, option_d, correct_answer)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              topicId,
              q.question,
              q.options[0],
              q.options[1],
              q.options[2],
              q.options[3],
              q.answer,
            ]
          );

          totalQuestions++;
        }
      }
    }

    await connection.commit();

    console.log("Import completed successfully!");
    console.log(`Categories: ${categories.length}`);
    console.log(`Topics: ${totalTopics}`);
    console.log(`Questions: ${totalQuestions}`);
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch {
        // The connection may not have an active transaction.
      }
    }

    console.error("Import failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (vite) await vite.close();
    if (connection) await connection.end();
  }
}

importQuestions();