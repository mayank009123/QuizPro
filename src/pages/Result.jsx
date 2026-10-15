import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Result() {
  const navigate = useNavigate();

  const [result, setResult] = useState(null);

  useEffect(() => {
    const savedResult = sessionStorage.getItem(
      "latestQuizResult"
    );

    if (savedResult) {
      try {
        setResult(JSON.parse(savedResult));
      } catch (error) {
        console.error(
          "Failed to load quiz result:",
          error
        );

        sessionStorage.removeItem(
          "latestQuizResult"
        );
      }
    }
  }, []);

  // =====================================================
  // IF THERE IS NO RESULT
  // =====================================================

  if (!result) {
    return (
      <main className="page-container">
        <div className="result-card">
          <h1>No Result Found</h1>

          <p>
            Please complete a quiz first to see your
            result.
          </p>

          <button
            type="button"
            className="primary-btn"
            onClick={() =>
              navigate("/quizzes")
            }
          >
            Go to Quizzes
          </button>
        </div>
      </main>
    );
  }

  // =====================================================
  // TRY AGAIN
  // =====================================================

  const handleTryAgain = () => {
    const category =
      result.categoryName ||
      result.category;

    const quiz =
      result.quizName ||
      result.quiz;

    if (!category || !quiz) {
      console.error(
        "Quiz information is missing from the result:",
        result
      );

      navigate("/quizzes");

      return;
    }

    navigate(
      `/instructions/${encodeURIComponent(
        category
      )}/${encodeURIComponent(quiz)}`
    );
  };

  // =====================================================
  // RESULT PAGE
  // =====================================================

  return (
    <main className="page-container">
      <div className="result-card">

        {/* =================================================
            HEADING
        ================================================= */}

        <div className="result-header">

          <div className="result-icon">
            🏆
          </div>
          <h1>
            Quiz Completed!
          </h1>

          <p>
            You have completed the{" "}
            <strong>
              {result.category}
            </strong>{" "}
            quiz.
          </p>

        </div>

        {/* =================================================
            SCORE
        ================================================= */}

        <div className="score-section">

          <div
            className="score-circle"
            style={{
              "--percentage": `${result.percentage}%`,
            }}
          >
            <div className="score-circle-inner">
              <span>
                {result.percentage}%
              </span>
            </div>
          </div>

          <h2>
            {result.correct} / {result.total}
          </h2>

          <p>
            Your Score
          </p>

        </div>

        {/* =================================================
            STATISTICS
        ================================================= */}

        <div className="result-stats">

          <div className="stat-card correct">

            <span className="stat-icon">
              ✓
            </span>

            <div>
              <h3>
                {result.correct}
              </h3>

              <p>
                Correct
              </p>
            </div>

          </div>

          <div className="stat-card wrong">

            <span className="stat-icon">
              ✕
            </span>

            <div>
              <h3>
                {result.wrong}
              </h3>

              <p>
                Wrong
              </p>
            </div>

          </div>

          <div className="stat-card unanswered">

            <span className="stat-icon">
              −
            </span>

            <div>
              <h3>
                {result.unanswered}
              </h3>

              <p>
                Unanswered
              </p>
            </div>

          </div>

        </div>

        {/* =================================================
            QUIZ INFORMATION
        ================================================= */}

        <div className="result-info">

          <div>
            <span>
              Category
            </span>

            <strong>
              {result.category}
            </strong>
          </div>

          <div>
            <span>
              Total Questions
            </span>

            <strong>
              {result.total}
            </strong>
          </div>

          <div>
            <span>
              Date
            </span>

            <strong>
              {result.date}
            </strong>
          </div>

        </div>

        {/* =================================================
            BUTTONS
        ================================================= */}

        <div className="result-actions">

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              navigate("/quizzes")
            }
          >
            ← All Quizzes
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={
              handleTryAgain
            }
          >
            Try Again
          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              navigate("/history")
            }
          >
            View History
          </button>

        </div>

      </div>
    </main>
  );
}

export default Result;