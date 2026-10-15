import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getQuestionContent } from "../utils/questionManager";

function QuizSelection() {
  const [quizzes, setQuizzes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getQuestionContent()
      .then((content) => { if (active) setQuizzes(content); })
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const categories = Object.keys(quizzes);

  const getCategoryIcon = (index) => {
    const icons = ["✎", "✎", "✦", "⌘", "✎", "♧"];
    return icons[index % icons.length];
  };

  if (loading) return <main className="quiz-selection-page"><div className="quiz-selection-container"><p>Loading quizzes from the database...</p></div></main>;
  if (error) return <main className="quiz-selection-page"><div className="quiz-selection-container"><h2>Unable to load quizzes</h2><p>{error}</p></div></main>;

  return (
    <main className="quiz-selection-page">
      <div className="quiz-selection-container">

        {/* HEADER */}

        <div className="quiz-selection-header">

          <div>
            <span className="quiz-selection-label">
              QUIZ LIBRARY
            </span>

            <h1>
              Choose your quiz
            </h1>

            <p>
              Select a category and challenge yourself.
              Test your knowledge and improve your score.
            </p>
          </div>

          <div className="quiz-category-total">
            <strong>
              {categories.length}
            </strong>

            <span>
              CATEGORIES
            </span>
          </div>

        </div>


        {/* CATEGORY GRID */}

        <div className="quiz-category-grid-modern">

          {categories.map((category, index) => {

            const quizNames =
              Object.keys(quizzes[category]);

            return (
              <article
                className="quiz-category-card-modern"
                key={category}
              >

                {/* CARD TOP */}

                <div className="quiz-card-top">

                  <span className="quiz-card-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="quiz-category-icon">
                    {getCategoryIcon(index)}
                  </div>

                </div>


                {/* CARD CONTENT */}

                <div className="quiz-card-content">

                  <span className="quiz-card-label">
                    CATEGORY
                  </span>

                  <h2>
                    {category}
                  </h2>

                  <p>
                    Explore quizzes and test your
                    knowledge in this category.
                  </p>

                </div>


                {/* CARD FOOTER */}

                <div className="quiz-card-footer">

                  <div className="quiz-count">

                    <strong>
                      {quizNames.length}
                    </strong>

                    <span>
                      {quizNames.length === 1
                        ? "Quiz available"
                        : "Quizzes available"}
                    </span>

                  </div>

                  <Link
                    to={`/category/${encodeURIComponent(category)}`}
                    className="quiz-view-button"
                  >
                    <span>
                      View Quizzes
                    </span>

                    <span className="quiz-view-arrow">
                      →
                    </span>
                  </Link>

                </div>

              </article>
            );
          })}

        </div>

      </div>
    </main>
  );
}

export default QuizSelection;