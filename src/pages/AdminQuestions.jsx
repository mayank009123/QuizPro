import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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

const EMPTY_QUESTION = {
  question: "",
  options: ["", "", "", ""],
  answer: "",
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

      {error && (
        <div className="admin-question-message error">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-question-message success">
          {success}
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
      </div>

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