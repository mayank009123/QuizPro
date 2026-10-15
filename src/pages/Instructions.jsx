import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  getQuestionContent,
} from "../utils/questionManager";

function Instructions() {
  const { category, quiz } = useParams();
  const navigate = useNavigate();

  const decodedCategory = decodeURIComponent(category);
  const decodedQuiz = decodeURIComponent(quiz);

  const [quizzes, setQuizzes] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    getQuestionContent()
      .then((content) => { if (active) setQuizzes(content); })
      .catch((error) => { if (active) setLoadError(error.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const questions = quizzes[decodedCategory]?.[decodedQuiz];

  const handleStartQuiz = async () => {
    const quizPath = `/quiz/${encodeURIComponent(
      decodedCategory
    )}/${encodeURIComponent(decodedQuiz)}`;

    try {
      if (
        document.documentElement.requestFullscreen &&
        !document.fullscreenElement
      ) {
        await document.documentElement.requestFullscreen({
          navigationUI: "hide",
        });

        await new Promise((resolve) => {
          if (document.fullscreenElement) {
            resolve();
            return;
          }

          const handleFullscreenChange = () => {
            document.removeEventListener(
              "fullscreenchange",
              handleFullscreenChange
            );

            resolve();
          };

          document.addEventListener(
            "fullscreenchange",
            handleFullscreenChange
          );

          setTimeout(() => {
            document.removeEventListener(
              "fullscreenchange",
              handleFullscreenChange
            );

            resolve();
          }, 1000);
        });
      }
    } catch (error) {
      console.error(
        "Fullscreen request failed:",
        error
      );
    }

    navigate(quizPath);
  };

  if (loading) {
    return <main className="instructions-page"><div className="instructions-card"><h1>Loading quiz...</h1></div></main>;
  }

  if (loadError) {
    return <main className="instructions-page"><div className="instructions-card"><h1>Unable to load quiz</h1><p>{loadError}</p><Link to="/quizzes" className="primary-btn">Back to Quizzes</Link></div></main>;
  }

  if (!questions) {
    return (
      <main className="instructions-page">
        <div className="instructions-card">

          <div className="instructions-error-icon">
            !
          </div>

          <span className="badge">
            QUIZ
          </span>

          <h1>Quiz not found.</h1>

          <p>
            The selected quiz could not be found or
            is no longer available.
          </p>

          <Link
            to="/quizzes"
            className="primary-btn"
          >
            ← Back to Quizzes
          </Link>

        </div>
      </main>
    );
  }

  return (
    <main className="instructions-page">

      {/* Back to quizzes */}

      <Link
        to="/quizzes"
        className="instructions-back"
      >
        ← Back to Quizzes
      </Link>

      {/* Main old-style card */}

      <div className="instructions-card">

        {/* Quiz icon */}

        <div className="quiz-icon large">
          📚
        </div>

        {/* Badge */}

        <span className="badge">
          QUIZ INSTRUCTIONS
        </span>

        {/* Quiz title */}

        <h1>{decodedQuiz}</h1>

        <p>
          Test your knowledge in{" "}
          <strong>{decodedQuiz}</strong> by
          answering the following multiple-choice
          questions.
        </p>

        {/* Quiz information */}

        <div className="rules">

          <div className="instruction-stat">
            <span className="instruction-stat-icon">
              #
            </span>

            <div>
              <strong>10</strong>
              <span>Questions</span>
            </div>
          </div>

          <div className="instruction-stat">
            <span className="instruction-stat-icon">
              ◷
            </span>

            <div>
              <strong>3</strong>
              <span>Minutes</span>
            </div>
          </div>

          <div className="instruction-stat">
            <span className="instruction-stat-icon">
              +
            </span>

            <div>
              <strong>+1</strong>
              <span>Correct</span>
            </div>
          </div>

          <div className="instruction-stat">
            <span className="instruction-stat-icon">
              0
            </span>

            <div>
              <strong>0</strong>
              <span>Negative Marking</span>
            </div>
          </div>

        </div>

        {/* Instructions */}

        <div className="instructions-heading">
          <span className="instructions-heading-line"></span>

          <span>
            BEFORE YOU START
          </span>

          <span className="instructions-heading-line"></span>
        </div>

        <ul className="instruction-list">

          <li>
            Each question has one correct answer.
          </li>

          <li>
            You can move between questions.
          </li>

          <li>
            You can change your answer before
            submitting.
          </li>

          <li>
            The quiz automatically submits when
            time expires.
          </li>

          <li>
            Your result will be displayed after
            submission.
          </li>

        </ul>

        {/* Start Quiz */}

        <div className="instructions-start">

          <button
            type="button"
            className="primary-btn instructions-start-btn"
            onClick={handleStartQuiz}
          >
            <span>Start Quiz</span>
            <span className="start-arrow">
              →
            </span>
          </button>

        </div>

      </div>
    </main>
  );
}

export default Instructions;