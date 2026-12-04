import { API_URL } from "./api";
import { apiFetch } from "./http";
const API_BASE = API_URL;

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await apiFetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the QuizPro backend. Start the Node server and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(data.message || "Admin authentication failed. Please log in again with an admin account.");
    }
    throw new Error(data.message || "The database request failed.");
  }
  return data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const validateQuestion = (question) => {
  const text = typeof question?.question === "string" ? question.question.trim() : "";
  const options = Array.isArray(question?.options) ? question.options.map((value) => typeof value === "string" ? value.trim() : "") : [];
  const answer = typeof question?.answer === "string" ? question.answer.trim() : "";
  if (!text) throw new Error("Question text is required.");
  if (options.length !== 4 || options.some((value) => !value)) throw new Error("All 4 options are required.");
  if (new Set(options.map((value) => value.toLowerCase())).size !== 4) throw new Error("All 4 options must be different.");
  if (!answer || !options.includes(answer)) throw new Error("The correct answer must exactly match one of the 4 options.");
  const rawDifficulty = typeof question?.difficulty === "string" ? question.difficulty.toLowerCase() : "";
  const result = { question: text, options, answer };
  // Only send difficulty when it is valid, so the backend can keep the existing value otherwise.
  if (["easy", "medium", "hard"].includes(rawDifficulty)) result.difficulty = rawDifficulty;
  return result;
};

export async function getQuestionContent({ includeAnswers = false } = {}) {
  const categories = await request("/categories");

  const content = {};
  for (const category of categories) {
    const topics = await request(`/topics/${category.id}`);
    content[category.name] = {};
    for (const topic of topics) {
      const questions = await request(includeAnswers
        ? `/admin/questions/topic/${topic.id}`
        : `/questions/${topic.id}`);
      content[category.name][topic.name] = questions;
    }
  }
  return content;
}

async function findCategory(categoryName) {
  const categories = await request("/categories");
  const category = categories.find((item) => item.name === categoryName);
  if (!category) throw new Error("The selected category no longer exists. Refresh the page.");
  return category;
}

async function findTopic(categoryName, topicName) {
  const category = await findCategory(categoryName);
  const topics = await request(`/topics/${category.id}`);
  const topic = topics.find((item) => item.name === topicName);
  if (!topic) throw new Error("The selected quiz/topic no longer exists. Refresh the page.");
  return { category, topic };
}

export async function addCategory(name) {
  return request("/admin/categories", json("POST", { name }));
}
export async function updateCategory(oldName, newName) {
  const category = await findCategory(oldName);
  return request(`/admin/categories/${category.id}`, json("PUT", { name: newName }));
}
export async function deleteCategory(name) {
  const category = await findCategory(name);
  return request(`/admin/categories/${category.id}`, { method: "DELETE" });
}
export async function addQuiz(categoryName, name) {
  const category = await findCategory(categoryName);
  return request("/admin/topics", json("POST", { category_id: category.id, name }));
}
export async function updateQuiz(categoryName, oldName, newName) {
  const { topic } = await findTopic(categoryName, oldName);
  return request(`/admin/topics/${topic.id}`, json("PUT", { name: newName }));
}
export async function deleteQuiz(categoryName, name) {
  const { topic } = await findTopic(categoryName, name);
  return request(`/admin/topics/${topic.id}`, { method: "DELETE" });
}
export async function addQuestion(categoryName, quizName, questionData) {
  const { topic } = await findTopic(categoryName, quizName);
  const question = validateQuestion(questionData);
  return request("/admin/questions", json("POST", { topic_id: topic.id, ...question }));
}
export async function updateQuestion(categoryName, quizName, questionId, questionData) {
  await findTopic(categoryName, quizName);
  const question = validateQuestion(questionData);
  return request(`/admin/questions/${Number(questionId)}`, json("PUT", question));
}
export async function deleteQuestion(categoryName, quizName, questionId) {
  await findTopic(categoryName, quizName);
  return request(`/admin/questions/${Number(questionId)}`, { method: "DELETE" });
}
