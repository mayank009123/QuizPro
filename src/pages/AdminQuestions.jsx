import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL } from "../utils/api";
import {
  addCategory,
  addQuestion,
  addQuiz,
  deleteCategory,
  deleteQuestion,
  deleteQuiz,
  getQuestionContent,
  updateCategory,
  updateQuestion,
  updateQuiz,
} from "../utils/questionManager";
import "./AdminQuestions.css";
import { apiFetch } from "../utils/http";

const EMPTY_QUESTION = {
  question: "",
  options: ["", "", "", ""],
  answer: "",
  difficulty: "medium",
};

function AdminQuestions() {
  const navigate = useNavigate();

  const [content, setContent] = useState({});
  const [loadingContent, setLoadingContent] = useState(true);

  const [activeTab, setActiveTab] =
    useState("categories");

  const [selectedCategory, setSelectedCategory] = useState("");

  const [selectedQuiz, setSelectedQuiz] = useState("");

  const [searchTerm, setSearchTerm] =
    useState("");

  const [modalType, setModalType] =
    useState(null);

  const [editingItem, setEditingItem] =
    useState(null);

  const [categoryName, setCategoryName] =
    useState("");

  const [quizName, setQuizName] =
    useState("");

  const [questionForm, setQuestionForm] =
    useState({
      ...EMPTY_QUESTION,
      options: ["", "", "", ""],
    });

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [aiCategories, setAiCategories] = useState([]);
  const [aiTopics, setAiTopics] = useState([]);
  const [aiCategoryId, setAiCategoryId] = useState("");
  const [aiTopicId, setAiTopicId] = useState("");
  const [aiDifficulty, setAiDifficulty] = useState("easy");
  const [aiCount, setAiCount] = useState(5);
  const [pendingAiQuestions, setPendingAiQuestions] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("quizProAiReviewQueue") || "[]"); } catch { return []; }
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);

  /* =====================================================
     CONTENT
     ===================================================== */

  const loadContent = async () => {
    setLoadingContent(true);
    try {
      const currentContent = await getQuestionContent({ includeAnswers: true });
      setContent(currentContent);
      const categoryNames = Object.keys(currentContent);
      const nextCategory = categoryNames.includes(selectedCategory)
        ? selectedCategory
        : (categoryNames[0] || "");
      setSelectedCategory(nextCategory);
      const quizNames = Object.keys(currentContent[nextCategory] || {});
      setSelectedQuiz(quizNames.includes(selectedQuiz) ? selectedQuiz : (quizNames[0] || ""));
      setError("");
    } catch (loadError) {
      setError(loadError.message || "Failed to load question content from MySQL.");
    } finally {
      setLoadingContent(false);
    }
  };

  useEffect(() => {
    loadContent();
    // Load once when the page opens; mutation handlers reload after successful writes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(
    () => Object.keys(content),
    [content]
  );

  const quizzes = useMemo(() => {
    if (!selectedCategory) {
      return [];
    }

    return Object.keys(
      content[selectedCategory] || {}
    );
  }, [
    content,
    selectedCategory,
  ]);

  const questions = useMemo(() => {
    if (
      !selectedCategory ||
      !selectedQuiz
    ) {
      return [];
    }

    return (
      content[selectedCategory]?.[
        selectedQuiz
      ] || []
    );
  }, [
    content,
    selectedCategory,
    selectedQuiz,
  ]);

  const filteredQuestions = useMemo(() => {
    const search =
      searchTerm.trim().toLowerCase();

    if (!search) {
      return questions;
    }

    return questions.filter(
      (item) =>
        item.question
          .toLowerCase()
          .includes(search) ||
        item.options.some((option) =>
          option
            .toLowerCase()
            .includes(search)
        )
    );
  }, [
    questions,
    searchTerm,
  ]);

  /* =====================================================
     HELPERS
     ===================================================== */

  const clearMessages = () => {
    setError("");
    setSuccess("");
  };

  const showSuccess = (message) => {
    setError("");
    setSuccess(message);

    window.setTimeout(() => {
      setSuccess("");
    }, 3000);
  };

  const closeModal = () => {
    setModalType(null);
    setEditingItem(null);
    setCategoryName("");
    setQuizName("");
    setQuestionForm({
      ...EMPTY_QUESTION,
      options: ["", "", "", ""],
    });
  };

  const handleCategoryChange = (
    category
  ) => {
    setSelectedCategory(category);

    const categoryQuizzes =
      Object.keys(
        content[category] || {}
      );

    setSelectedQuiz(
      categoryQuizzes[0] || ""
    );

    setSearchTerm("");
  };

  const handleQuizChange = (
    quiz
  ) => {
    setSelectedQuiz(quiz);
    setSearchTerm("");
  };

  const aiApiRequest = async (path, options = {}) => {
    const baseUrl = API_URL.replace(/\/api\/?$/, "");
    const response = await apiFetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "AI question-bank request failed.");
    return data;
  };

  const loadAiCatalog = async () => {
    const categoryRows = await aiApiRequest("/api/categories");
    setAiCategories(categoryRows);
    const category = categoryRows.find((item) => String(item.id) === String(aiCategoryId)) || categoryRows[0];
    if (!category) {
      setAiTopics([]);
      setAiCategoryId("");
      setAiTopicId("");
      return;
    }
    setAiCategoryId(String(category.id));
    const topicRows = await aiApiRequest(`/api/topics/${category.id}`);
    setAiTopics(topicRows);
    const topic = topicRows.find((item) => String(item.id) === String(aiTopicId)) || topicRows[0];
    setAiTopicId(topic ? String(topic.id) : "");
  };

  const saveAiReviewQueue = (questions) => {
    setPendingAiQuestions(questions);
    sessionStorage.setItem("quizProAiReviewQueue", JSON.stringify(questions));
  };

  const loadPendingAiQuestions = () => {
    setAiLoading(true);
    try {
      const saved = JSON.parse(sessionStorage.getItem("quizProAiReviewQueue") || "[]");
      setPendingAiQuestions(Array.isArray(saved) ? saved : []);
    } catch {
      saveAiReviewQueue([]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiCategoryChange = async (categoryId) => {
    setAiCategoryId(categoryId);
    setAiTopicId("");
    setAiTopics([]);
    if (!categoryId) return;
    try {
      const rows = await aiApiRequest(`/api/topics/${categoryId}`);
      setAiTopics(rows);
      setAiTopicId(rows[0] ? String(rows[0].id) : "");
    } catch (loadError) {
      setError(loadError.message);
    }
  };

  const handleGenerateAiQuestions = async (event) => {
    event.preventDefault();
    clearMessages();
    if (!aiTopicId) {
      setError("Select a category and topic first.");
      return;
    }
    setAiGenerating(true);
    try {
      const current = JSON.parse(sessionStorage.getItem("quizProAiReviewQueue") || "[]");
      const existingQuestions = current.map((item) => item.question).filter(Boolean);

      const data = await aiApiRequest("/api/admin/ai/generate-questions", {
        method: "POST",
        body: JSON.stringify({
          topic_id: Number(aiTopicId),
          difficulty: aiDifficulty,
          count: Number(aiCount),
          existing_questions: existingQuestions,
        }),
      });
      const freshCurrent = JSON.parse(sessionStorage.getItem("quizProAiReviewQueue") || "[]");
      const existingKeys = new Set(freshCurrent.map((item) => `${item.topic_id}:${item.question.toLowerCase().trim()}`));
      const additions = (data.questions || []).filter((item) => !existingKeys.has(`${item.topic_id}:${item.question.toLowerCase().trim()}`));
      saveAiReviewQueue([...freshCurrent, ...additions]);
      showSuccess(data.message || `${additions.length} question(s) added to the temporary review queue.`);
    } catch (generateError) {
      setError(generateError.message);
    } finally {
      setAiGenerating(false);
    }
  };

  const handleReviewAiQuestion = async (questionId, action) => {
    clearMessages();
    const selected = pendingAiQuestions.find((item) => String(item.temp_id) === String(questionId));
    if (!selected) return;
    try {
      if (action === "approve") {
        const data = await aiApiRequest("/api/admin/ai/approve-questions", {
          method: "POST",
          body: JSON.stringify({ questions: [selected] }),
        });
        showSuccess(data.message || "Question approved and added to the bank.");
        await loadContent();
      } else {
        showSuccess("Question rejected and removed from the temporary review queue.");
      }
      saveAiReviewQueue(pendingAiQuestions.filter((item) => String(item.temp_id) !== String(questionId)));
    } catch (reviewError) {
      setError(reviewError.message);
    }
  };

  const handleApproveAllAiQuestions = async () => {
    if (!pendingAiQuestions.length) return;
    if (!window.confirm(`Approve all ${pendingAiQuestions.length} remaining questions and add them to the database?`)) return;
    clearMessages();
    try {
      const data = await aiApiRequest("/api/admin/ai/approve-questions", {
        method: "POST",
        body: JSON.stringify({ questions: pendingAiQuestions }),
      });
      saveAiReviewQueue([]);
      await loadContent();
      showSuccess(data.message || "All questions approved.");
    } catch (reviewError) {
      setError(reviewError.message);
    }
  };

  const handleRejectAllAiQuestions = () => {
    if (!pendingAiQuestions.length) return;
    if (!window.confirm(`Reject all ${pendingAiQuestions.length} remaining questions? They will be removed from this temporary queue and will not be saved to MySQL.`)) return;
    saveAiReviewQueue([]);
    showSuccess("All remaining questions rejected and removed from the temporary queue.");
  };

  useEffect(() => {
    if (activeTab === "ai-review") {
      loadAiCatalog().catch((loadError) => setError(loadError.message));
      loadPendingAiQuestions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  /* =====================================================
     CATEGORY MANAGEMENT
     ===================================================== */

  const openAddCategory = () => {
    clearMessages();

    setCategoryName("");
    setEditingItem(null);
    setModalType("add-category");
  };

  const openEditCategory = (
    category
  ) => {
    clearMessages();

    setCategoryName(category);
    setEditingItem(category);
    setModalType("edit-category");
  };

  const handleSaveCategory = async (
    event
  ) => {
    event.preventDefault();
    clearMessages();

    try {
      const newName =
        categoryName.trim();

      if (
        modalType ===
        "add-category"
      ) {
        await addCategory(newName);

        setSelectedCategory(newName);
        setSelectedQuiz("");

        showSuccess(
          "Category added successfully."
        );
      } else {
        await updateCategory(
          editingItem,
          newName
        );

        if (
          selectedCategory ===
          editingItem
        ) {
          setSelectedCategory(newName);

          const updatedContent = await getQuestionContent({ includeAnswers: true });

          const updatedQuizzes =
            Object.keys(
              updatedContent[newName] || {}
            );

          setSelectedQuiz(
            updatedQuizzes[0] || ""
          );
        }

        showSuccess(
          "Category updated successfully."
        );
      }

      closeModal();
      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  const handleDeleteCategory = async (
    category
  ) => {
    const confirmed =
      window.confirm(
        `Delete the category "${category}"?\n\nThis will also delete all quizzes and questions inside it.`
      );

    if (!confirmed) {
      return;
    }

    clearMessages();

    try {
      await deleteCategory(category);

      const updatedContent = await getQuestionContent({ includeAnswers: true });

      const remainingCategories =
        Object.keys(updatedContent);

      const nextCategory =
        remainingCategories[0] || "";

      const nextQuizzes =
        nextCategory
          ? Object.keys(
              updatedContent[
                nextCategory
              ] || {}
            )
          : [];

      setSelectedCategory(
        nextCategory
      );

      setSelectedQuiz(
        nextQuizzes[0] || ""
      );

      showSuccess(
        "Category deleted successfully."
      );

      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  /* =====================================================
     QUIZ MANAGEMENT
     ===================================================== */

  const openAddQuiz = () => {
    clearMessages();

    if (!selectedCategory) {
      setError(
        "Select a category first."
      );
      return;
    }

    setQuizName("");
    setEditingItem(null);
    setModalType("add-quiz");
  };

  const openEditQuiz = (
    quiz
  ) => {
    clearMessages();

    setQuizName(quiz);
    setEditingItem(quiz);
    setModalType("edit-quiz");
  };

  const handleSaveQuiz = async (
    event
  ) => {
    event.preventDefault();
    clearMessages();

    try {
      const newName =
        quizName.trim();

      if (
        modalType ===
        "add-quiz"
      ) {
        await addQuiz(
          selectedCategory,
          newName
        );

        setSelectedQuiz(newName);

        showSuccess(
          "Quiz added successfully."
        );
      } else {
        await updateQuiz(
          selectedCategory,
          editingItem,
          newName
        );

        if (
          selectedQuiz ===
          editingItem
        ) {
          setSelectedQuiz(newName);
        }

        showSuccess(
          "Quiz updated successfully."
        );
      }

      closeModal();
      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  const handleDeleteQuiz = async (
    quiz
  ) => {
    const confirmed =
      window.confirm(
        `Delete the quiz "${quiz}"?\n\nAll questions inside this quiz will also be deleted.`
      );

    if (!confirmed) {
      return;
    }

    clearMessages();

    try {
      await deleteQuiz(
        selectedCategory,
        quiz
      );

      const updatedContent = await getQuestionContent({ includeAnswers: true });

      const remainingQuizzes =
        Object.keys(
          updatedContent[
            selectedCategory
          ] || {}
        );

      setSelectedQuiz(
        remainingQuizzes[0] || ""
      );

      showSuccess(
        "Quiz deleted successfully."
      );

      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  /* =====================================================
     QUESTION MANAGEMENT
     ===================================================== */

  const openAddQuestion = () => {
    clearMessages();

    if (!selectedCategory) {
      setError(
        "Select a category first."
      );
      return;
    }

    if (!selectedQuiz) {
      setError(
        "Select a quiz first."
      );
      return;
    }

    setQuestionForm({
      ...EMPTY_QUESTION,
      options: ["", "", "", ""],
    });

    setEditingItem(null);
    setModalType("add-question");
  };

  const openEditQuestion = (
    question
  ) => {
    clearMessages();

    setQuestionForm({
      question:
        question.question,
      options: [
        question.options[0] || "",
        question.options[1] || "",
        question.options[2] || "",
        question.options[3] || "",
      ],
      answer:
        question.answer,
      difficulty:
        question.difficulty || "medium",
    });

    setEditingItem(question);
    setModalType("edit-question");
  };

  const handleQuestionTextChange = (
    event
  ) => {
    setQuestionForm(
      (current) => ({
        ...current,
        question:
          event.target.value,
      })
    );
  };

  const handleOptionChange = (
    index,
    value
  ) => {
    setQuestionForm(
      (current) => {
        const options = [
          ...current.options,
        ];

        const previousValue =
          options[index];

        options[index] = value;

        return {
          ...current,
          options,
          answer:
            current.answer ===
            previousValue
              ? value
              : current.answer,
        };
      }
    );
  };

  const handleAnswerChange = (
    event
  ) => {
    setQuestionForm(
      (current) => ({
        ...current,
        answer:
          event.target.value,
      })
    );
  };

  const handleSaveQuestion = async (
    event
  ) => {
    event.preventDefault();
    clearMessages();

    try {
      if (
        modalType ===
        "add-question"
      ) {
        await addQuestion(
          selectedCategory,
          selectedQuiz,
          questionForm
        );

        showSuccess(
          "Question added successfully."
        );
      } else {
        await updateQuestion(
          selectedCategory,
          selectedQuiz,
          editingItem.id,
          questionForm
        );

        showSuccess(
          "Question updated successfully."
        );
      }

      closeModal();
      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  const handleDeleteQuestion = async (
    question
  ) => {
    const confirmed =
      window.confirm(
        `Delete Question #${question.id}?\n\nThis action cannot be undone.`
      );

    if (!confirmed) {
      return;
    }

    clearMessages();

    try {
      await deleteQuestion(
        selectedCategory,
        selectedQuiz,
        question.id
      );

      showSuccess(
        "Question deleted successfully."
      );

      await loadContent();
    } catch (error) {
      setError(error.message);
    }
  };

  /* =====================================================
     MODAL TITLE
     ===================================================== */

  const getModalTitle = () => {
    switch (modalType) {
      case "add-category":
        return "Add Category";

      case "edit-category":
        return "Edit Category";

      case "add-quiz":
        return "Add Quiz";

      case "edit-quiz":
        return "Edit Quiz";

      case "add-question":
        return "Add Question";

      case "edit-question":
        return "Edit Question";

      default:
        return "";
    }
  };

  /* =====================================================
     RENDER
     ===================================================== */

  if (loadingContent) {
    return (
      <div className="admin-page admin-questions-page">
        <div className="question-manager-empty">
          <h3>Loading question content...</h3>
          <p>Connecting to the QuizPro MySQL database.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page admin-questions-page">
      <div className="admin-page-header">
        <div className="admin-header-content">
          <span className="admin-badge">
            QUIZPRO ADMIN
          </span>

          <h1>Manage Questions</h1>

          <p>
            Manage categories, quizzes,
            topics, and quiz questions.
          </p>
        </div>

        <button
          type="button"
          className="admin-back-btn"
          onClick={() =>
            navigate("/admin")
          }
        >
          ← Back to Dashboard
        </button>
      </div>

      {/* =================================================
          FLOATING TOAST NOTIFICATIONS
         ================================================= */}
      {(success || error) && (
        <div className="admin-toast-container" role="status" aria-live="polite">
          {error && (
            <div className="admin-toast admin-toast-error">
              <span className="admin-toast-icon">✕</span>
              <div className="admin-toast-body">
                <strong>Error</strong>
                <p>{error}</p>
              </div>
              <button
                type="button"
                className="admin-toast-close"
                onClick={() => setError("")}
                aria-label="Close notification"
              >
                ×
              </button>
            </div>
          )}

          {success && (
            <div className="admin-toast admin-toast-success">
              <span className="admin-toast-icon">✓</span>
              <div className="admin-toast-body">
                <strong>Success</strong>
                <p>{success}</p>
              </div>
              <button
                type="button"
                className="admin-toast-close"
                onClick={() => setSuccess("")}
                aria-label="Close notification"
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}

      {/* =================================================
          TABS
         ================================================= */}

      <div className="question-manager-tabs">
        <button
          type="button"
          className={
            activeTab ===
            "categories"
              ? "active"
              : ""
          }
          onClick={() => {
            clearMessages();
            setActiveTab(
              "categories"
            );
          }}
        >
          Categories
          <span>
            {categories.length}
          </span>
        </button>

        <button
          type="button"
          className={
            activeTab ===
            "quizzes"
              ? "active"
              : ""
          }
          onClick={() => {
            clearMessages();
            setActiveTab(
              "quizzes"
            );
          }}
        >
          Quizzes / Topics
          <span>
            {categories.reduce(
              (total, category) =>
                total +
                Object.keys(
                  content[category] ||
                    {}
                ).length,
              0
            )}
          </span>
        </button>

        <button
          type="button"
          className={
            activeTab ===
            "questions"
              ? "active"
              : ""
          }
          onClick={() => {
            clearMessages();
            setActiveTab(
              "questions"
            );
          }}
        >
          Questions
          <span>
            {categories.reduce(
              (
                total,
                category
              ) =>
                total +
                Object.values(
                  content[category] ||
                    {}
                ).reduce(
                  (
                    quizTotal,
                    quizQuestions
                  ) =>
                    quizTotal +
                    quizQuestions.length,
                  0
                ),
              0
            )}
          </span>
        </button>

        <button
          type="button"
          className={activeTab === "ai-review" ? "active" : ""}
          onClick={() => {
            clearMessages();
            setActiveTab("ai-review");
          }}
        >
          AI Question Review
          <span>{pendingAiQuestions.length}</span>
        </button>
      </div>

      {/* =================================================
          AI QUESTION REVIEW TAB
         ================================================= */}
      {activeTab === "ai-review" && (
        <section className="question-manager-panel">
          <div className="question-manager-toolbar">
            <div>
              <h2>AI Question Bank</h2>
              <p>Generate questions with AI, then approve them before they become available in quizzes.</p>
            </div>
            <button type="button" className="manager-edit-btn" onClick={loadPendingAiQuestions} disabled={aiLoading}>
              Refresh Question List
            </button>
          </div>

          <form onSubmit={handleGenerateAiQuestions} className="question-filters" style={{ alignItems: "end", marginBottom: 24 }}>
            <label>
              Category
              <select value={aiCategoryId} onChange={(event) => handleAiCategoryChange(event.target.value)}>
                <option value="">Select category</option>
                {aiCategories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>
              Topic
              <select value={aiTopicId} onChange={(event) => setAiTopicId(event.target.value)} disabled={!aiCategoryId}>
                <option value="">Select topic</option>
                {aiTopics.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label>
              Difficulty
              <select value={aiDifficulty} onChange={(event) => setAiDifficulty(event.target.value)}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label>
              Questions per batch (1–10)
              <select value={aiCount} onChange={(event) => setAiCount(Number(event.target.value))}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </label>
            <button type="submit" className="admin-primary-btn" disabled={aiGenerating || !aiTopicId}>
              {aiGenerating ? "Generating with AI..." : "Generate Questions"}
            </button>
          </form>

          <div className="question-manager-toolbar">
            <div>
              <h2>Questions to review ({pendingAiQuestions.length})</h2>
              <p>Only approved questions are included in the adaptive quiz question pool.</p>
            </div>
          </div>

          {aiLoading ? (
            <div className="question-manager-empty"><h3>Loading question list...</h3></div>
          ) : pendingAiQuestions.length === 0 ? (
            <div className="question-manager-empty">
              <div>🤖</div>
              <h3>No AI questions waiting for review</h3>
              <p>Generate a batch above. New AI questions stay in this temporary queue until you approve or reject them. Only approved questions are saved to MySQL.</p>
            </div>
          ) : (
            <div className="admin-question-list">
              {pendingAiQuestions.map((question) => (
                <article className="admin-question-card" key={question.temp_id}>
                  <div className="admin-question-top">
                    <span className="question-number"> {question.difficulty?.toUpperCase()}</span>
                    <span>{question.category} → {question.topic}</span>
                  </div>
                  <h3>{question.question}</h3>
                  <div className="admin-question-options">
                    {question.options.map((option, index) => {
                      const correct = option === question.answer;
                      return (
                        <div key={`${question.temp_id}-${index}`} className={correct ? "admin-question-option correct" : "admin-question-option"}>
                          <span>{String.fromCharCode(65 + index)}</span>
                          <p>{option}</p>
                          {correct && <strong>Correct answer</strong>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="admin-question-actions" style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
                    <button type="button" className="manager-delete-btn" onClick={() => handleReviewAiQuestion(question.temp_id, "reject")}>Reject</button>
                    <button type="button" className="admin-primary-btn" onClick={() => handleReviewAiQuestion(question.temp_id, "approve")}>Approve & Add to Bank</button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {pendingAiQuestions.length > 0 && (
            <div className="admin-question-actions" style={{ display: "flex", gap: 12, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--border-color, #e5e7eb)" }}>
              <button type="button" className="manager-delete-btn" onClick={handleRejectAllAiQuestions}>Reject All</button>
              <button type="button" className="admin-primary-btn" onClick={handleApproveAllAiQuestions}>Approve All & Add to Bank</button>
            </div>
          )}
        </section>
      )}

      {/* =================================================
          CATEGORIES TAB
         ================================================= */}

      {activeTab ===
        "categories" && (
        <section className="question-manager-panel">
          <div className="question-manager-toolbar">
            <div>
              <h2>
                Categories
              </h2>

              <p>
                Create and organize
                your quiz categories.
              </p>
            </div>

            <button
              type="button"
              className="admin-primary-btn"
              onClick={
                openAddCategory
              }
            >
              + Add Category
            </button>
          </div>

          {categories.length ===
          0 ? (
            <div className="question-manager-empty">
              <div>📂</div>

              <h3>
                No categories yet
              </h3>

              <p>
                Add your first
                category to start
                building quizzes.
              </p>
            </div>
          ) : (
            <div className="manager-grid">
              {categories.map(
                (category) => {
                  const quizCount =
                    Object.keys(
                      content[
                        category
                      ] || {}
                    ).length;

                  const questionCount =
                    Object.values(
                      content[
                        category
                      ] || {}
                    ).reduce(
                      (
                        total,
                        questions
                      ) =>
                        total +
                        questions.length,
                      0
                    );

                  return (
                    <div
                      className="manager-card"
                      key={
                        category
                      }
                    >
                      <div className="manager-card-icon">
                        📁
                      </div>

                      <div className="manager-card-content">
                        <h3>
                          {category}
                        </h3>

                        <div className="manager-card-stats">
                          <span>
                            {
                              quizCount
                            }{" "}
                            {quizCount ===
                            1
                              ? "Quiz"
                              : "Quizzes"}
                          </span>

                          <span>
                            {
                              questionCount
                            }{" "}
                            {questionCount ===
                            1
                              ? "Question"
                              : "Questions"}
                          </span>
                        </div>
                      </div>

                      <div className="manager-card-actions">
                        <button
                          type="button"
                          className="manager-edit-btn"
                          onClick={() =>
                            openEditCategory(
                              category
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="manager-delete-btn"
                          onClick={() =>
                            handleDeleteCategory(
                              category
                            )
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>
      )}

      {/* =================================================
          QUIZZES TAB
         ================================================= */}

      {activeTab ===
        "quizzes" && (
        <section className="question-manager-panel">
          <div className="question-manager-toolbar">
            <div>
              <h2>
                Quizzes / Topics
              </h2>

              <p>
                Manage quizzes inside
                each category.
              </p>
            </div>

            <button
              type="button"
              className="admin-primary-btn"
              onClick={openAddQuiz}
            >
              + Add Quiz
            </button>
          </div>

          <div className="manager-select-row">
            <label>
              Category

              <select
                value={
                  selectedCategory
                }
                onChange={(event) =>
                  handleCategoryChange(
                    event.target
                      .value
                  )
                }
              >
                <option value="">
                  Select category
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={
                        category
                      }
                      value={
                        category
                      }
                    >
                      {category}
                    </option>
                  )
                )}
              </select>
            </label>
          </div>

          {!selectedCategory ? (
            <div className="question-manager-empty">
              <div>📂</div>

              <h3>
                Select a category
              </h3>

              <p>
                Choose a category to
                view its quizzes.
              </p>
            </div>
          ) : quizzes.length ===
            0 ? (
            <div className="question-manager-empty">
              <div>📚</div>

              <h3>
                No quizzes yet
              </h3>

              <p>
                Add a quiz to this
                category.
              </p>
            </div>
          ) : (
            <div className="manager-list">
              {quizzes.map(
                (quiz) => {
                  const questionCount =
                    content[
                      selectedCategory
                    ]?.[quiz]
                      ?.length || 0;

                  return (
                    <div
                      className="manager-list-item"
                      key={quiz}
                    >
                      <div className="manager-list-main">
                        <div className="manager-card-icon">
                          📚
                        </div>

                        <div>
                          <h3>
                            {quiz}
                          </h3>

                          <p>
                            {
                              questionCount
                            }{" "}
                            {questionCount ===
                            1
                              ? "question"
                              : "questions"}
                          </p>
                        </div>
                      </div>

                      <div className="manager-card-actions">
                        <button
                          type="button"
                          className="manager-edit-btn"
                          onClick={() =>
                            openEditQuiz(
                              quiz
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="manager-delete-btn"
                          onClick={() =>
                            handleDeleteQuiz(
                              quiz
                            )
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </section>
      )}

      {/* =================================================
          QUESTIONS TAB
         ================================================= */}

      {activeTab ===
        "questions" && (
        <section className="question-manager-panel">
          <div className="question-manager-toolbar">
            <div>
              <h2>
                Questions
              </h2>

              <p>
                Search, add, edit, and
                delete quiz questions.
              </p>
            </div>

            <button
              type="button"
              className="admin-primary-btn"
              onClick={
                openAddQuestion
              }
            >
              + Add Question
            </button>
          </div>

          <div className="question-filters">
            <label>
              Category

              <select
                value={
                  selectedCategory
                }
                onChange={(event) =>
                  handleCategoryChange(
                    event.target
                      .value
                  )
                }
              >
                <option value="">
                  Select category
                </option>

                {categories.map(
                  (category) => (
                    <option
                      key={
                        category
                      }
                      value={
                        category
                      }
                    >
                      {category}
                    </option>
                  )
                )}
              </select>
            </label>

            <label>
              Quiz / Topic

              <select
                value={
                  selectedQuiz
                }
                onChange={(event) =>
                  handleQuizChange(
                    event.target
                      .value
                  )
                }
                disabled={
                  !selectedCategory
                }
              >
                <option value="">
                  Select quiz
                </option>

                {quizzes.map(
                  (quiz) => (
                    <option
                      key={quiz}
                      value={quiz}
                    >
                      {quiz}
                    </option>
                  )
                )}
              </select>
            </label>

            <label className="question-search">
              Search Questions

              <input
                type="search"
                value={
                  searchTerm
                }
                onChange={(event) =>
                  setSearchTerm(
                    event.target
                      .value
                  )
                }
                placeholder="Search question or option..."
                disabled={
                  !selectedQuiz
                }
              />
            </label>
          </div>

          {!selectedCategory ||
          !selectedQuiz ? (
            <div className="question-manager-empty">
              <div>📝</div>

              <h3>
                Select a quiz
              </h3>

              <p>
                Choose a category and
                quiz to manage its
                questions.
              </p>
            </div>
          ) : questions.length ===
            0 ? (
            <div className="question-manager-empty">
              <div>📝</div>

              <h3>
                No questions yet
              </h3>

              <p>
                Add the first question
                to this quiz.
              </p>
            </div>
          ) : filteredQuestions.length ===
            0 ? (
            <div className="question-manager-empty">
              <div>🔎</div>

              <h3>
                No matching questions
              </h3>

              <p>
                Try a different
                search term.
              </p>
            </div>
          ) : (
            <div className="admin-question-list">
              {filteredQuestions.map(
                (question) => (
                  <div
                    className="admin-question-card"
                    key={
                      question.id
                    }
                  >
                    <div className="admin-question-top">
                      <span className="question-number">
                        #
                        {
                          question.id
                        }
                      </span>

                      <div className="admin-question-actions">
                        <button
                          type="button"
                          className="manager-edit-btn"
                          onClick={() =>
                            openEditQuestion(
                              question
                            )
                          }
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="manager-delete-btn"
                          onClick={() =>
                            handleDeleteQuestion(
                              question
                            )
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    <h3>
                      {
                        question.question
                      }
                    </h3>

                    <div className="admin-question-options">
                      {question.options.map(
                        (
                          option,
                          optionIndex
                        ) => {
                          const isAnswer =
                            option ===
                            question.answer;

                          return (
                            <div
                              key={`${question.id}-${optionIndex}`}
                              className={
                                isAnswer
                                  ? "admin-question-option correct"
                                  : "admin-question-option"
                              }
                            >
                              <span>
                                {String.fromCharCode(
                                  65 +
                                    optionIndex
                                )}
                              </span>

                              <p>
                                {
                                  option
                                }
                              </p>

                              {isAnswer && (
                                <strong>
                                  Correct
                                </strong>
                              )}
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      )}

      {/* =================================================
          MODAL
         ================================================= */}

      {modalType && (
        <div
          className="question-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeModal();
            }
          }}
        >
          <div className="question-modal">
            <div className="question-modal-header">
              <div>
                <span className="admin-badge">
                  QUIZPRO ADMIN
                </span>

                <h2>
                  {getModalTitle()}
                </h2>
              </div>

              <button
                type="button"
                className="question-modal-close"
                onClick={
                  closeModal
                }
              >
                ×
              </button>
            </div>

            {/* CATEGORY FORM */}

            {(modalType ===
              "add-category" ||
              modalType ===
                "edit-category") && (
              <form
                onSubmit={
                  handleSaveCategory
                }
              >
                <div className="question-form-group">
                  <label>
                    Category Name

                    <input
                      type="text"
                      value={
                        categoryName
                      }
                      onChange={(
                        event
                      ) =>
                        setCategoryName(
                          event.target
                            .value
                        )
                      }
                      placeholder="Enter category name"
                      autoFocus
                    />
                  </label>
                </div>

                <div className="question-modal-actions">
                  <button
                    type="button"
                    className="manager-cancel-btn"
                    onClick={
                      closeModal
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="admin-primary-btn"
                  >
                    {modalType ===
                    "add-category"
                      ? "Add Category"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}

            {/* QUIZ FORM */}

            {(modalType ===
              "add-quiz" ||
              modalType ===
                "edit-quiz") && (
              <form
                onSubmit={
                  handleSaveQuiz
                }
              >
                <div className="question-form-group">
                  <label>
                    Category

                    <input
                      type="text"
                      value={
                        selectedCategory
                      }
                      disabled
                    />
                  </label>
                </div>

                <div className="question-form-group">
                  <label>
                    Quiz / Topic Name

                    <input
                      type="text"
                      value={
                        quizName
                      }
                      onChange={(
                        event
                      ) =>
                        setQuizName(
                          event.target
                            .value
                        )
                      }
                      placeholder="Enter quiz name"
                      autoFocus
                    />
                  </label>
                </div>

                <div className="question-modal-actions">
                  <button
                    type="button"
                    className="manager-cancel-btn"
                    onClick={
                      closeModal
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="admin-primary-btn"
                  >
                    {modalType ===
                    "add-quiz"
                      ? "Add Quiz"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}

            {/* QUESTION FORM */}

            {(modalType ===
              "add-question" ||
              modalType ===
                "edit-question") && (
              <form
                onSubmit={
                  handleSaveQuestion
                }
              >
                <div className="question-form-context">
                  <span>
                    {
                      selectedCategory
                    }
                  </span>

                  <span>
                    →
                  </span>

                  <strong>
                    {selectedQuiz}
                  </strong>
                </div>

                <div className="question-form-group">
                  <label>
                    Question

                    <textarea
                      value={
                        questionForm.question
                      }
                      onChange={
                        handleQuestionTextChange
                      }
                      placeholder="Enter the question..."
                      rows="4"
                      autoFocus
                    />
                  </label>
                </div>

                <div className="question-options-form">
                  {questionForm.options.map(
                    (
                      option,
                      index
                    ) => (
                      <div
                        className="question-form-group"
                        key={index}
                      >
                        <label>
                          Option{" "}
                          {String.fromCharCode(
                            65 +
                              index
                          )}

                          <input
                            type="text"
                            value={
                              option
                            }
                            onChange={(
                              event
                            ) =>
                              handleOptionChange(
                                index,
                                event
                                  .target
                                  .value
                              )
                            }
                            placeholder={`Enter option ${String.fromCharCode(
                              65 +
                                index
                            )}`}
                          />
                        </label>
                      </div>
                    )
                  )}
                </div>

                <div className="question-form-group">
                  <label>
                    Difficulty

                    <select
                      value={questionForm.difficulty || "medium"}
                      onChange={(event) =>
                        setQuestionForm((current) => ({
                          ...current,
                          difficulty: event.target.value,
                        }))
                      }
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </label>
                </div>

                <div className="question-form-group">
                  <label>
                    Correct Answer

                    <select
                      value={
                        questionForm.answer
                      }
                      onChange={
                        handleAnswerChange
                      }
                    >
                      <option value="">
                        Select the correct answer
                      </option>

                      {questionForm.options
                        .map(
                          (
                            option,
                            index
                          ) => ({
                            option,
                            index,
                          })
                        )
                        .filter(
                          ({
                            option,
                          }) =>
                            option.trim()
                        )
                        .map(
                          ({
                            option,
                            index,
                          }) => (
                            <option
                              key={`${index}-${option}`}
                              value={
                                option
                              }
                            >
                              {String.fromCharCode(
                                65 +
                                  index
                              )}{" "}
                              —{" "}
                              {
                                option
                              }
                            </option>
                          )
                        )}
                    </select>
                  </label>
                </div>

                <div className="question-modal-actions">
                  <button
                    type="button"
                    className="manager-cancel-btn"
                    onClick={
                      closeModal
                    }
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="admin-primary-btn"
                  >
                    {modalType ===
                    "add-question"
                      ? "Add Question"
                      : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminQuestions;