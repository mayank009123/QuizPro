import { API_URL } from "../utils/api";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  getQuestionContent,
} from "../utils/questionManager";

import { shuffleArray } from "../utils/quizUtils";

import QuestionCard from "../components/QuestionCard";
import QuestionNavigation from "../components/QuestionNavigation";
import Timer from "../components/Timer";
import { apiFetch } from "../utils/http";

function Quiz() {
  const { category = "", quiz = "" } = useParams();
  const navigate = useNavigate();

  const decodedCategory = decodeURIComponent(category);
  const decodedQuiz = decodeURIComponent(quiz);

  // --------------------------------------------------
  // PAGE STATE
  // --------------------------------------------------

  const [questions, setQuestions] = useState([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);
  const [questionLoadError, setQuestionLoadError] = useState("");

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(180);
  const [submitted, setSubmitted] = useState(false);

  const submissionLock = useRef(false);

  useEffect(() => {
    document.body.classList.add("quiz-taking");

    return () => {
      document.body.classList.remove("quiz-taking");
    };
  }, []);

  // --------------------------------------------------
  // LOAD QUESTIONS
  // --------------------------------------------------

  useEffect(() => {
    let active = true;

    async function loadQuestions() {
      setQuestionsLoading(true);
      setQuestionLoadError("");
      setQuestions([]);

      try {
        // Supports either a synchronous return value or a Promise.
        const content = await getQuestionContent();

        if (!active) return;

        // Expected structure:
        // {
        //   "Category": {
        //     "Quiz Name": [question, question, ...]
        //   }
        // }

        let questionBank =
          content?.[decodedCategory]?.[decodedQuiz];

        // Also support a response containing the selected
        // quiz directly as an array or under "questions".
        if (!Array.isArray(questionBank)) {
          if (Array.isArray(content?.questions)) {
            questionBank = content.questions;
          } else if (Array.isArray(content)) {
            questionBank = content;
          } else {
            questionBank = [];
          }
        }

        if (questionBank.length === 0) {
          setQuestions([]);
          return;
        }

        // Ask the backend to select questions using this user's recent
        // performance for the selected topic. Keep the existing random
        // selection as a fallback so quizzes remain usable if the adaptive
        // endpoint is temporarily unavailable.
        let selectedQuestions = null;
        const topicId = Number(questionBank[0]?.topic_id);
        const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

        if (Number.isInteger(topicId) && topicId > 0 && hasSession) {
          try {
            const adaptiveResponse = await apiFetch(
              `${API_URL}/adaptive-questions/${topicId}`
            );

            if (adaptiveResponse.ok) {
              const adaptiveData = await adaptiveResponse.json();
              if (Array.isArray(adaptiveData.questions) && adaptiveData.questions.length > 0) {
                selectedQuestions = adaptiveData.questions;
                console.info("Adaptive quiz selection:", adaptiveData.adaptation);
              }
            } else {
              console.warn("Adaptive selection unavailable; using random questions.");
            }
          } catch (adaptiveError) {
            console.warn("Adaptive selection request failed; using random questions.", adaptiveError);
          }
        }

        if (!selectedQuestions) {
          const shuffled = shuffleArray([...questionBank]);
          selectedQuestions = shuffled.slice(0, Math.min(10, shuffled.length));
        }

        if (active) setQuestions(selectedQuestions);
      } catch (error) {
        console.error("Question loading failed:", error);

        if (active) {
          setQuestionLoadError(
            error?.message || "Unable to load quiz questions."
          );
        }
      } finally {
        if (active) {
          setQuestionsLoading(false);
        }
      }
    }

    loadQuestions();

    return () => {
      active = false;
    };
  }, [decodedCategory, decodedQuiz]);

  // --------------------------------------------------
  // USER SESSION
  // --------------------------------------------------

  const getLoggedInUser = () => {
    const savedUser = sessionStorage.getItem("quizProUser");

    if (!savedUser) return null;

    try {
      return JSON.parse(savedUser);
    } catch {
      sessionStorage.removeItem("quizProUser");
      return null;
    }
  };

  // --------------------------------------------------
  // SUBMIT QUIZ
  // --------------------------------------------------

  const submitQuiz = useCallback(async () => {
    if (submitted || submissionLock.current) {
      return;
    }

    if (questions.length === 0) {
      alert("There are no questions to submit.");
      return;
    }

    const loggedInUser = getLoggedInUser();
    const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

    if (!loggedInUser || !hasSession) {
      alert("Your session has expired. Please log in again.");
      navigate("/login");
      return;
    }

    submissionLock.current = true;
    setSubmitted(true);

    try {
      const submittedAnswers = questions.map((question, index) => ({
        question_id: Number(question.id),
        userAnswer: answers[index] !== undefined ? answers[index] : null,
      }));

      const topicId = Number(questions[0]?.topic_id);
      if (!Number.isInteger(topicId) || topicId <= 0) {
        throw new Error("This quiz is missing its database topic ID. Reload the quiz and try again.");
      }

      // ----------------------------------------------
      // SAVE RESULT TO BACKEND / MYSQL
      // ----------------------------------------------

      const controller = new AbortController();

      const timeout = setTimeout(() => {
        controller.abort();
      }, 10000);

      let response;

      try {
        response = await apiFetch(`${API_URL}/results`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            topic_id: topicId,
            answers: submittedAnswers,
          }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeout);
      }

      const responseText = await response.text();

      let responseData = {};

      if (responseText) {
        try {
          responseData = JSON.parse(responseText);
        } catch {
          responseData = {};
        }
      }

      if (!response.ok) {
        throw new Error(
          responseData.message ||
            `Failed to save your result. Server returned ${response.status}.`
        );
      }

      if (!responseData.result || typeof responseData.result !== "object") {
        throw new Error("The server saved the attempt but did not return the verified result. Please check your history.");
      }

      // Only display the score and answer key returned by the server after grading.
      sessionStorage.setItem(
        "latestQuizResult",
        JSON.stringify(responseData.result)
      );

      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch (error) {
        console.warn("Could not exit fullscreen:", error);
      }

      navigate("/result");
    } catch (error) {
      console.error("Quiz submission error:", error);

      const message =
        error?.name === "AbortError"
          ? "The server took too long to save your result. Please try again."
          : error instanceof TypeError
            ? "Unable to connect to the quiz server. Please make sure the backend is running."
            : error.message ||
              "Your quiz result could not be saved. Please try again.";

      alert(message);

      submissionLock.current = false;
      setSubmitted(false);
    }
  }, [
    answers,
    decodedCategory,
    decodedQuiz,
    navigate,
    questions,
    submitted,
  ]);

  // --------------------------------------------------
  // LOADING / ERROR / EMPTY STATES
  // --------------------------------------------------

  if (questionsLoading) {
    return (
      <main className="quiz-page">
        <div className="page-container">
          <h1>Loading questions...</h1>
          <p>Please wait while your quiz is loaded.</p>
        </div>
      </main>
    );
  }

  if (questionLoadError) {
    return (
      <main className="page-container">
        <h1>Unable to Load Questions</h1>
        <p>{questionLoadError}</p>
        <button
          type="button"
          className="primary-btn"
          onClick={() => navigate("/quizzes")}
        >
          Back to Quizzes
        </button>
      </main>
    );
  }

  if (questions.length === 0) {
    return (
      <main className="page-container">
        <h1>No Questions Found</h1>
        <p>
          No questions were found for {decodedCategory} - {decodedQuiz}.
        </p>
        <p>
          Check that the question manager returns the selected quiz's
          questions in the expected format.
        </p>
        <button
          type="button"
          className="primary-btn"
          onClick={() => navigate("/quizzes")}
        >
          Back to Quizzes
        </button>
      </main>
    );
  }

  // Prevent an invalid index from being rendered.
  const safeCurrentQuestion = Math.min(
    currentQuestion,
    questions.length - 1
  );

  const question = questions[safeCurrentQuestion];

  // --------------------------------------------------
  // ANSWER / NAVIGATION HANDLERS
  // --------------------------------------------------

  const handleAnswer = (answer) => {
    if (submitted) return;

    setAnswers((previous) => ({
      ...previous,
      [safeCurrentQuestion]: answer,
    }));
  };

  const goNext = () => {
    if (submitted) return;

    setCurrentQuestion((previous) =>
      Math.min(previous + 1, questions.length - 1)
    );
  };

  const goPrevious = () => {
    if (submitted) return;

    setCurrentQuestion((previous) =>
      Math.max(previous - 1, 0)
    );
  };

  const progress = Math.round(
    ((safeCurrentQuestion + 1) / questions.length) * 100
  );

  // --------------------------------------------------
  // QUIZ PAGE
  // --------------------------------------------------

  return (
    <main className="quiz-page">
      <div className="quiz-topbar">
        <div>
          <span className="quiz-category">
            {decodedCategory} - {decodedQuiz}
          </span>
          <h1>Quiz</h1>
        </div>

        <Timer
          timeLeft={timeLeft}
          setTimeLeft={setTimeLeft}
          onTimeUp={submitQuiz}
        />
      </div>

      <div className="quiz-layout">
        <section className="quiz-main">
          <div className="progress-info">
            <span>
              Question {safeCurrentQuestion + 1} of {questions.length}
            </span>
            <span>{progress}%</span>
          </div>

          <div
            className="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>

          <QuestionCard
            question={question}
            selectedAnswer={answers[safeCurrentQuestion]}
            onAnswer={handleAnswer}
          />

          <div className="quiz-controls">
            <button
              type="button"
              className="secondary-btn"
              onClick={goPrevious}
              disabled={safeCurrentQuestion === 0 || submitted}
            >
              ← Previous
            </button>

            {safeCurrentQuestion === questions.length - 1 ? (
              <button
                type="button"
                className="primary-btn"
                onClick={submitQuiz}
                disabled={submitted}
              >
                {submitted ? "Submitting..." : "Submit Quiz"}
              </button>
            ) : (
              <button
                type="button"
                className="primary-btn"
                onClick={goNext}
                disabled={submitted}
              >
                Next →
              </button>
            )}
          </div>
        </section>

        <aside>
          <QuestionNavigation
            total={questions.length}
            current={safeCurrentQuestion}
            answers={answers}
            onSelect={(index) => {
              if (!submitted) {
                setCurrentQuestion(index);
              }
            }}
          />

          <div className="legend">
            <p>
              <span className="legend-dot answered-dot" />
              Answered
            </p>
            <p>
              <span className="legend-dot" />
              Unanswered
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default Quiz;
