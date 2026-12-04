import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/http";

function History() {
  const navigate = useNavigate();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ==========================================
  // LOAD HISTORY FROM MYSQL
  // ==========================================
  const fetchResults = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(
        `${API_URL}/results`,
        {}
      );

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          sessionStorage.removeItem("quizProUser");
          navigate("/login");
          return;
        }

        throw new Error(
          "Failed to fetch quiz history"
        );
      }

      const data = await response.json();

      setResults(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(
        "History fetch error:",
        error
      );

      setError(
        "Unable to load quiz history."
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================
  // LOAD HISTORY WHEN PAGE OPENS
  // ==========================================
  useEffect(() => {
    fetchResults();
  }, []);


  // ==========================================
  // CALCULATE STATISTICS
  // ==========================================
  const totalAttempts = results.length;

  const averageScore =
    totalAttempts > 0
      ? Math.round(
          results.reduce(
            (total, result) =>
              total +
              Number(result.percentage || 0),
            0
          ) / totalAttempts
        )
      : 0;

  const bestScore =
    totalAttempts > 0
      ? Math.max(
          ...results.map((result) =>
            Number(result.percentage || 0)
          )
        )
      : 0;

  // ==========================================
  // FORMAT DATE
  // ==========================================
  const formatDate = (date) => {
    if (!date) {
      return "Date unavailable";
    }

    return new Date(date).toLocaleString(
      undefined,
      {
        dateStyle: "medium",
        timeStyle: "short",
      }
    );
  };

  // ==========================================
  // SCORE STATUS
  // ==========================================
  const getScoreStatus = (percentage) => {
    const score = Number(percentage || 0);

    if (score >= 80) {
      return {
        label: "Excellent",
        className: "history-status-excellent",
      };
    }

    if (score >= 60) {
      return {
        label: "Good",
        className: "history-status-good",
      };
    }

    if (score >= 40) {
      return {
        label: "Keep Practicing",
        className: "history-status-practice",
      };
    }

    return {
      label: "Needs Improvement",
      className: "history-status-low",
    };
  };

  return (
    <main className="history-page">

      {/* =====================================
          HEADER
      ===================================== */}
      <section className="history-page-header">

        <div>
          <span className="history-page-label">
            YOUR PROGRESS
          </span>

          <h1>Quiz History</h1>

          <p>
            Review your previous quiz attempts
            and track your progress over time.
          </p>
        </div>


      </section>

      {/* =====================================
          LOADING
      ===================================== */}
      {loading && (
        <section className="history-state-card">

          <div className="history-loading-spinner"></div>

          <h2>
            Loading history...
          </h2>

          <p>
            Please wait while we load your
            quiz results.
          </p>

        </section>
      )}

      {/* =====================================
          ERROR
      ===================================== */}
      {!loading && error && (
        <section className="history-state-card">

          <div className="history-state-icon history-error-icon">
            !
          </div>

          <h2>
            Unable to Load History
          </h2>

          <p>{error}</p>

          <button
            type="button"
            className="history-primary-button"
            onClick={fetchResults}
          >
            Try Again
          </button>

        </section>
      )}

      {/* =====================================
          EMPTY STATE
      ===================================== */}
      {!loading &&
        !error &&
        results.length === 0 && (
          <section className="history-state-card">

            <div className="history-state-icon">
              ◷
            </div>

            <h2>
              No quizzes attempted yet
            </h2>

            <p>
              Take your first quiz to start
              tracking your progress.
            </p>

            <Link
              to="/quizzes"
              className="history-primary-button"
            >
              Take a Quiz
              <span>→</span>
            </Link>

          </section>
        )}

      {/* =====================================
          RESULTS
      ===================================== */}
      {!loading &&
        !error &&
        results.length > 0 && (
          <>

            {/* =================================
                STATISTICS
            ================================= */}
            <section className="history-stat-grid">

              <div className="history-stat-card">

                <div className="history-stat-icon">
                  ◷
                </div>

                <div>
                  <span>
                    TOTAL ATTEMPTS
                  </span>

                  <strong>
                    {totalAttempts}
                  </strong>

                  <small>
                    Quiz attempts
                  </small>
                </div>

              </div>

              <div className="history-stat-card">

                <div className="history-stat-icon">
                  %
                </div>

                <div>
                  <span>
                    AVERAGE SCORE
                  </span>

                  <strong>
                    {averageScore}%
                  </strong>

                  <small>
                    Across all quizzes
                  </small>
                </div>

              </div>

              <div className="history-stat-card">

                <div className="history-stat-icon">
                  ★
                </div>

                <div>
                  <span>
                    BEST SCORE
                  </span>

                  <strong>
                    {bestScore}%
                  </strong>

                  <small>
                    Your highest result
                  </small>
                </div>

              </div>

            </section>

            {/* =================================
                HISTORY SECTION
            ================================= */}
            <section className="history-results-section">

              <div className="history-results-heading">

                <div>
                  <span>
                    RECENT ACTIVITY
                  </span>

                  <h2>
                    Your quiz attempts
                  </h2>
                </div>

                <span className="history-attempt-count">
                  {totalAttempts}{" "}
                  {totalAttempts === 1
                    ? "attempt"
                    : "attempts"}
                </span>

              </div>

              {/* TABLE HEADER */}
              <div className="history-table-header">

                <span>QUIZ</span>
                <span>SCORE</span>
                <span>RESULT</span>
                <span>DATE</span>
                <span></span>

              </div>

              {/* RESULTS */}
              <div className="history-results-list">

                {results.map((result) => {
                  const percentage = Number(
                    result.percentage || 0
                  );

                  const status =
                    getScoreStatus(
                      percentage
                    );

                  return (
                    <article
                      className="history-result-card"
                      key={result.id}
                    >

                      {/* QUIZ */}
                      <div className="history-result-main">

                        <div className="history-result-icon">
                          ✎
                        </div>

                        <div>
                          <span className="history-category">
                            {result.category}
                          </span>

                          <h3>
                            Quiz Attempt
                          </h3>

                          <p>
                            {formatDate(
                              result.created_at
                            )}
                          </p>
                        </div>

                      </div>

                      {/* SCORE */}
                      <div className="history-score-block">

                        <span>
                          SCORE
                        </span>

                        <strong>
                          {result.score} /{" "}
                          {result.total_questions}
                        </strong>

                      </div>

                      {/* RESULT */}
                      <div className="history-result-block">

                        <div className="history-percentage-row">

                          <strong>
                            {percentage}%
                          </strong>

                          <span
                            className={`history-status ${status.className}`}
                          >
                            {status.label}
                          </span>

                        </div>

                        <div className="history-progress">
                          <span
                            style={{
                              width: `${Math.min(
                                Math.max(
                                  percentage,
                                  0
                                ),
                                100
                              )}%`,
                            }}
                          />
                        </div>

                      </div>

                      {/* DATE */}
                      <div className="history-date-block">

                        <span>
                          COMPLETED
                        </span>

                        <strong>
                          {new Date(
                            result.created_at
                          ).toLocaleDateString(
                            undefined,
                            {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </strong>

                      </div>

                      {/* DETAILS */}
                      <div className="history-action">

                        <Link
                          to={`/history/${result.id}`}
                          className="history-details-button"
                        >
                          Details
                          <span>→</span>
                        </Link>

                      </div>

                    </article>
                  );
                })}

              </div>

            </section>

          </>
        )}

    </main>
  );
}

export default History;