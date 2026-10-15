import { Link } from "react-router-dom";

function Home() {
  return (
    <main className="home-page">
      <section className="hero">
        <div className="hero-content">
          <span className="badge">LEARN • TEST • IMPROVE</span>

          <h1>
            Welcome to <span>QuizPro</span>
          </h1>

          <p>
            Test your knowledge, improve your skills, and
            track your learning progress with interactive
            quizzes.
          </p>

          <div className="hero-buttons">
            <Link to="/quizzes" className="primary-btn">
              Start Quiz / Login
            </Link>

            <Link to="/history" className="secondary-btn">
              View History
            </Link>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="feature-card">
          <div className="feature-icon">📝</div>
          <h3>Multiple Quizzes</h3>
          <p>
            Choose from different academic and technical
            subjects.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">⏱️</div>
          <h3>Timed Tests</h3>
          <p>
            Challenge yourself with a countdown timer.
          </p>
        </div>

        <div className="feature-card">
          <div className="feature-icon">📊</div>
          <h3>Track Results</h3>
          <p>
            Review your scores and previous quiz attempts.
          </p>
        </div>
      </section>
    </main>
  );
}

export default Home;