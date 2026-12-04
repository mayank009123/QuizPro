import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  getQuestionContent,
} from "../utils/questionManager";

function CategoryQuiz() {
  const { category } = useParams();

  const decodedCategory = decodeURIComponent(category);

  const [allQuizzes, setAllQuizzes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getQuestionContent()
      .then((content) => { if (active) setAllQuizzes(content); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const categoryQuizzes = allQuizzes[decodedCategory];

  if (loading) return <main className="page-container"><h1>Loading quizzes...</h1></main>;
  if (error) return <main className="page-container"><h1>Unable to load quizzes</h1><p>{error}</p></main>;

  if (!categoryQuizzes) {
    return (
      <main className="page-container">
        <h1>Category not found</h1>

        <Link to="/quizzes" className="primary-btn">
          Back to Categories
        </Link>
      </main>
    );
  }

  const quizNames = Object.keys(categoryQuizzes);

  return (
    <main className="page-container">
      <div className="category-quiz-container">

        <div className="category-quiz-header">
          {/* BACK BUTTON */}
          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: "16px" }}>
            <Link
              to="/quizzes"
              className="page-nav-btn"
              title="Back to Categories"
            >
              ← Back
            </Link>
          </div>

          <span className="badge">
            {decodedCategory.toUpperCase()}
          </span>

          <h1>{decodedCategory}</h1>

          <p>
            Choose a quiz from this category.
          </p>
        </div>

        <div className="category-quiz-grid">

          {quizNames.map((quizName) => {
            const questions = categoryQuizzes[quizName];

            return (
              <div
                key={quizName}
                className="category-quiz-card"
              >
                <h2>{quizName}</h2>

                <p>
                  {questions.length} Questions
                </p>

                <Link
                  to={`/instructions/${encodeURIComponent(
                    decodedCategory
                  )}/${encodeURIComponent(quizName)}`}
                  className="primary-btn"
                >
                  Start Quiz
                </Link>
              </div>
            );
          })}

        </div>

      </div>
    </main>
  );
}

export default CategoryQuiz;