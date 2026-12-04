import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../utils/http";

function HistoryDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  // Admin results link to this shared details page with ?admin=true.
  const isAdminView = new URLSearchParams(window.location.search).get("admin") === "true";
  const backPath = isAdminView ? "/admin/results" : "/history";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    const loadDetails = async () => {
      try {
        const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

        if (!id) {
          throw new Error("History ID is missing.");
        }

        if (!hasSession) {
          throw new Error("You are not logged in.");
        }

        const detailsUrl = isAdminView
          ? `${API_URL}/admin/results/${id}/details`
          : `${API_URL}/results/${id}`;

        const response = await apiFetch(detailsUrl, {
          method: "GET",
          headers: {
          },
        });

        const responseText = await response.text();

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            sessionStorage.removeItem("quizProUser");
            navigate("/login");
            return;
          }

          let message = `Server returned status ${response.status}.`;

          try {
            const errorData = JSON.parse(responseText);

            if (errorData?.message) {
              message = errorData.message;
            }
          } catch {
            if (responseText) {
              message = responseText.substring(0, 300);
            }
          }

          throw new Error(message);
        }

        let responseData;

        try {
          responseData = JSON.parse(responseText);
        } catch {
          throw new Error(
            "Server returned invalid JSON. Please check your backend."
          );
        }

        setData(responseData);
      } catch (error) {
        console.error("History details error:", error);

        setError(
          error.message || "Unable to load quiz details."
        );
      } finally {
        setLoading(false);
      }
    };

    loadDetails();
  }, [id, isAdminView]);

  /* =====================================================
     LOADING
  ===================================================== */

  if (loading) {
    return (
      <main className={`history-details-page ${isAdminView ? "admin-history-details-page" : ""}` }>
        <div className="history-details-state">
          <div className="history-loading-spinner"></div>

          <h1>Loading Details...</h1>

          <p>
            Please wait while we load your quiz details.
          </p>
        </div>
      </main>
    );
  }

  /* =====================================================
     ERROR
  ===================================================== */

  if (error) {
    return (
      <main className={`history-details-page ${isAdminView ? "admin-history-details-page" : ""}` }>
        <div className="history-details-state">
          <div className="history-error-icon">!</div>

          <h1>Unable to Load</h1>

          <p>{error}</p>

          <button
            type="button"
            className="history-details-primary-button"
            onClick={() => navigate(backPath)}
          >
            {isAdminView ? "← Back to All Results" : "← Back to History"}
          </button>
        </div>
      </main>
    );
  }

  /* =====================================================
     RESULT
  ===================================================== */

  const result = data?.result;

  if (!result) {
    return (
      <main className={`history-details-page ${isAdminView ? "admin-history-details-page" : ""}` }>
        <div className="history-details-state">
          <div className="history-error-icon">!</div>

          <h1>No Result Found</h1>

          <p>
            The selected quiz result could not be found.
          </p>

          <button
            type="button"
            className="history-details-primary-button"
            onClick={() => navigate(backPath)}
          >
            {isAdminView ? "← Back to All Results" : "← Back to History"}
          </button>
        </div>
      </main>
    );
  }

  const quizDetails = Array.isArray(result.quiz_details)
    ? result.quiz_details
    : [];

  /* =====================================================
     HELPERS
  ===================================================== */

  const getValue = (value) => {
    if (value === null || value === undefined) {
      return "";
    }

    if (typeof value === "object") {
      return (
        value.text ??
        value.answer ??
        value.option ??
        value.value ??
        ""
      );
    }

    return String(value);
  };

  const getQuestionOptions = (question) => {
    if (Array.isArray(question.options)) {
      return question.options;
    }

    if (Array.isArray(question.choices)) {
      return question.choices;
    }

    if (Array.isArray(question.answers)) {
      return question.answers;
    }

    return [];
  };

  const getUserAnswer = (question) => {
    return (
      question.userAnswer ??
      question.selectedAnswer ??
      question.answer ??
      question.user_answer ??
      ""
    );
  };

  const getCorrectAnswer = (question) => {
    return (
      question.correctAnswer ??
      question.correct_answer ??
      question.answer ??
      ""
    );
  };

  const answersAreEqual = (a, b) => {
    const first = getValue(a).trim();
    const second = getValue(b).trim();

    if (!first || !second) {
      return false;
    }

    return first.toLowerCase() === second.toLowerCase();
  };

  const percentage = Number(result.percentage || 0);

  const getPerformance = () => {
    if (percentage >= 80) {
      return {
        label: "Excellent",
        className: "performance-excellent",
      };
    }

    if (percentage >= 60) {
      return {
        label: "Good",
        className: "performance-good",
      };
    }

    if (percentage >= 40) {
      return {
        label: "Keep Practicing",
        className: "performance-practice",
      };
    }

    return {
      label: "Needs Improvement",
      className: "performance-low",
    };
  };

  const performance = getPerformance();

  const completedDate = result.created_at
    ? new Date(result.created_at)
    : null;

  /* =====================================================
     PAGE
  ===================================================== */

  return (
    <main className={`history-details-page ${isAdminView ? "admin-history-details-page" : ""}` }>

      {/* =================================================
          HEADER
      ================================================= */}

      <section className="history-details-header">

        <button
          type="button"
          className="history-back-link"
          onClick={() => navigate(backPath)}
        >
          {isAdminView ? "← Back to All Results" : "← Back to History"}
        </button>

        <span className="history-details-label">
          QUIZ RESULT
        </span>

        <h1>{result.category}</h1>

        <p>
          Review your answers and see how you performed.
        </p>

      </section>

      {/* =================================================
          RESULT OVERVIEW
      ================================================= */}

      <section className="history-details-overview">

        <div className="history-score-card">

          <div className="history-score-circle">
            <span>{percentage}%</span>
          </div>

          <div className="history-score-content">

            <span className="history-card-label">
              OVERALL SCORE
            </span>

            <h2>{performance.label}</h2>

            <p>
              You answered{" "}
              <strong>{result.score}</strong>{" "}
              out of{" "}
              <strong>{result.total_questions}</strong>{" "}
              questions correctly.
            </p>

          </div>

        </div>

        <div className="history-details-stats">

          <div className="history-detail-stat">
            <span className="history-stat-icon">
              ✓
            </span>

            <div>
              <span>Correct</span>
              <strong>{result.score}</strong>
            </div>
          </div>

          <div className="history-detail-stat">
            <span className="history-stat-icon">
              #
            </span>

            <div>
              <span>Total Questions</span>
              <strong>
                {result.total_questions}
              </strong>
            </div>
          </div>

          <div className="history-detail-stat">
            <span className="history-stat-icon">
              %
            </span>

            <div>
              <span>Percentage</span>
              <strong>{percentage}%</strong>
            </div>
          </div>

          <div className="history-detail-stat">
            <span className="history-stat-icon">
              ◷
            </span>

            <div>
              <span>Completed</span>
              <strong>
                {completedDate
                  ? completedDate.toLocaleDateString(
                      undefined,
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      }
                    )
                  : "N/A"}
              </strong>
            </div>
          </div>

        </div>

      </section>

      {/* =================================================
          PROGRESS
      ================================================= */}

      <section className="history-performance-card">

        <div className="history-performance-header">

          <div>
            <span>PERFORMANCE</span>

            <h2>Quiz Performance</h2>
          </div>

          <strong>{percentage}%</strong>

        </div>

        <div className="history-performance-bar">
          <span
            style={{
              width: `${Math.min(
                Math.max(percentage, 0),
                100
              )}%`,
            }}
          />
        </div>

        <div className="history-performance-footer">

          <span>
            {result.score} correct answers
          </span>

          <span>
            {Math.max(
              Number(result.total_questions || 0) -
                Number(result.score || 0),
              0
            )}{" "}
            incorrect / unanswered
          </span>

        </div>

      </section>

      {/* =================================================
          ANSWER REVIEW
      ================================================= */}

      <section className="history-details-section">

        <div className="history-section-heading">

          <div>
            <span>ANSWER REVIEW</span>

            <h2>Question Details</h2>
          </div>

          <div className="history-section-count">
            {quizDetails.length}{" "}
            {quizDetails.length === 1
              ? "Question"
              : "Questions"}
          </div>

        </div>

        {quizDetails.length === 0 ? (

          <div className="history-no-details">

            <div className="history-no-details-icon">
              ◷
            </div>

            <h3>
              Question details are unavailable
            </h3>

            <p>
              Detailed question information was not
              saved for this quiz attempt.
            </p>

          </div>

        ) : (

          <div className="history-question-list">

            {quizDetails.map((question, index) => {

              const options =
                getQuestionOptions(question);

              const userAnswer =
                getUserAnswer(question);

              const correctAnswer =
                getCorrectAnswer(question);

              const hasUserAnswer =
                getValue(userAnswer).trim() !== "";

              const isCorrect =
                question.isCorrect === true ||
                question.correct === true ||
                answersAreEqual(
                  userAnswer,
                  correctAnswer
                );

              const isUnanswered =
                !hasUserAnswer;

              const statusClass =
                isUnanswered
                  ? "question-unanswered"
                  : isCorrect
                  ? "question-correct"
                  : "question-incorrect";

              const statusText =
                isUnanswered
                  ? "Not Answered"
                  : isCorrect
                  ? "Correct"
                  : "Incorrect";

              return (
                <article
                  key={
                    question.id ??
                    question.questionId ??
                    index
                  }
                  className={`history-question-card ${statusClass}`}
                >

                  {/* QUESTION HEADER */}

                  <div className="history-question-header">

                    <div className="history-question-title">

                      <span className="history-question-number">
                        {index + 1}
                      </span>

                      <div>
                        <span className="history-question-label">
                          QUESTION {index + 1}
                        </span>

                        <h3>
                          {question.question}
                        </h3>
                      </div>

                    </div>

                    <span className="history-question-status">
                      {statusText}
                    </span>

                  </div>

                  {/* OPTIONS */}

                  {options.length > 0 ? (

                    <div className="history-options">

                      {options.map(
                        (option, optionIndex) => {

                          const optionText =
                            getValue(option);

                          const isSelected =
                            answersAreEqual(
                              optionText,
                              userAnswer
                            );

                          const isCorrectOption =
                            answersAreEqual(
                              optionText,
                              correctAnswer
                            );

                          let optionClass =
                            "history-option";

                          let icon = "";

                          if (
                            isSelected &&
                            isCorrectOption
                          ) {
                            optionClass +=
                              " option-selected-correct";

                            icon = "✓";
                          } else if (
                            isSelected &&
                            !isCorrectOption
                          ) {
                            optionClass +=
                              " option-selected-wrong";

                            icon = "✕";
                          } else if (
                            isCorrectOption &&
                            !isSelected
                          ) {
                            optionClass +=
                              " option-correct-answer";

                            icon = "✓";
                          }

                          return (
                            <div
                              key={optionIndex}
                              className={optionClass}
                            >

                              <span className="history-option-number">
                                {String.fromCharCode(
                                  65 + optionIndex
                                )}
                              </span>

                              <span className="history-option-text">
                                {optionText}
                              </span>

                              <span className="history-option-icon">
                                {icon}
                              </span>

                            </div>
                          );
                        }
                      )}

                    </div>

                  ) : (

                    <div className="history-no-options">

                      <div>
                        <span>
                          Your Answer
                        </span>

                        <strong>
                          {hasUserAnswer
                            ? getValue(userAnswer)
                            : "Not answered"}
                        </strong>
                      </div>

                      <div>
                        <span>
                          Correct Answer
                        </span>

                        <strong>
                          {getValue(correctAnswer) ||
                            "N/A"}
                        </strong>
                      </div>

                    </div>

                  )}

                </article>
              );
            })}

          </div>
        )}

      </section>

      {/* =================================================
          FOOTER
      ================================================= */}

      <div className="history-details-footer">

        <button
          type="button"
          className="history-details-primary-button"
          onClick={() => navigate(backPath)}
        >
          {isAdminView ? "← Back to All Results" : "← Back to History"}
        </button>

      </div>

    </main>
  );
}

export default HistoryDetails;