import { Link } from "react-router-dom";
import "./Home.css";

const PILLARS = [
  {
    icon: "🎯",
    title: "Adaptive Difficulty",
    description:
      "Each quiz tunes its Easy, Medium, and Hard question mix using your last 5 attempts in that topic.",
  },
  {
    icon: "⏱️",
    title: "Timed Exam Mode",
    description:
      "Stay focused with a live countdown timer, question navigator, and accidental-exit protection.",
  },
  {
    icon: "🛡️",
    title: "Server-Verified Grading",
    description:
      "Answer keys never leave the server during an attempt. Scores and breakdowns are graded in MySQL.",
  },
  {
    icon: "📊",
    title: "Attempt Analytics",
    description:
      "Inspect past scores, track topic averages over time, and review every question answer-by-answer.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "STEP 01",
    title: "Choose a Category & Topic",
    description:
      "Browse organized subject tracks and pick a focused 10-question assessment.",
  },
  {
    step: "STEP 02",
    title: "Complete the Timed Quiz",
    description:
      "Move freely between questions, flag your progress in the navigator, and submit when ready.",
  },
  {
    step: "STEP 03",
    title: "Review Detailed Breakdown",
    description:
      "See your exact score, inspect correct answers, and unlock harder adaptive mixes next round.",
  },
];

const ADAPTIVE_TIERS = [
  {
    range: "New / 40% – 69%",
    tier: "Balanced Medium",
    mix: "3 Easy · 5 Medium · 2 Hard",
  },
  {
    range: "Below 40%",
    tier: "Foundation Easy",
    mix: "7 Easy · 3 Medium · 0 Hard",
  },
  {
    range: "70% – 84%",
    tier: "Challenging",
    mix: "1 Easy · 5 Medium · 4 Hard",
  },
  {
    range: "85% and above",
    tier: "Mastery Hard",
    mix: "0 Easy · 3 Medium · 7 Hard",
  },
];

function Home() {
  return (
    <main className="home-page">
      {/* 1. Split Hero Section */}
      <section className="home-shell home-hero-grid">
        <div className="home-hero-copy">
          <span className="home-eyebrow">
            <span className="home-eyebrow-dot" aria-hidden="true" />
            Adaptive Assessment Platform
          </span>

          <h1>
            Master Every Subject with <span>QuizPro</span>
          </h1>

          <p className="home-hero-lead">
            Practice with adaptive multiple-choice quizzes that adjust to your
            recent performance, grade every attempt securely on the server, and
            track your progress topic by topic.
          </p>

          <div className="home-hero-actions">
            <Link to="/quizzes" className="primary-btn">
              Start Quiz / Login
            </Link>
            <Link to="/history" className="secondary-btn">
              View History
            </Link>
          </div>

          <div className="home-trust-row">
            <span className="home-trust-item">
              <span className="home-trust-check" aria-hidden="true">✓</span>
              Server-side grading
            </span>
            <span className="home-trust-item">
              <span className="home-trust-check" aria-hidden="true">✓</span>
              Adaptive difficulty
            </span>
            <span className="home-trust-item">
              <span className="home-trust-check" aria-hidden="true">✓</span>
              Detailed attempt review
            </span>
          </div>
        </div>

        {/* Visual Quiz Session Preview */}
        <aside className="home-preview-card" aria-label="Sample quiz preview">
          <div className="home-preview-top">
            <span className="home-preview-pill">Adaptive · Medium</span>
            <span className="home-preview-timer">04:32 left</span>
          </div>

          <div className="home-preview-progress-wrap">
            <div className="home-preview-progress-label">
              <span>Question 6 of 10</span>
              <span>60% complete</span>
            </div>
            <div className="home-preview-bar">
              <div className="home-preview-bar-fill" />
            </div>
          </div>

          <p className="home-preview-question">
            Which HTTP cookie attribute prevents client-side JavaScript from
            reading a session token?
          </p>

          <div className="home-preview-options">
            <div className="home-preview-option">
              <span className="home-preview-letter">A</span>
              <span>SameSite=Lax</span>
            </div>
            <div className="home-preview-option is-selected">
              <span className="home-preview-letter">B</span>
              <span>HttpOnly</span>
            </div>
            <div className="home-preview-option">
              <span className="home-preview-letter">C</span>
              <span>Max-Age</span>
            </div>
            <div className="home-preview-option">
              <span className="home-preview-letter">D</span>
              <span>Path=/</span>
            </div>
          </div>
        </aside>
      </section>

      {/* 2. Core Platform Pillars */}
      <section className="home-shell">
        <div className="home-section-head">
          <span className="home-section-kicker">Why QuizPro</span>
          <h2>Built for focused practice and reliable scoring</h2>
          <p>
            Every quiz session combines randomized question delivery with
            transparent performance tracking.
          </p>
        </div>

        <div className="home-pillars-grid">
          {PILLARS.map((item) => (
            <article className="home-pillar-card" key={item.title}>
              <div className="home-pillar-icon" aria-hidden="true">
                {item.icon}
              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 3. How It Works */}
      <section className="home-shell">
        <div className="home-section-head">
          <span className="home-section-kicker">How It Works</span>
          <h2>Three steps from topic selection to mastery</h2>
        </div>

        <div className="home-steps-grid">
          {WORKFLOW_STEPS.map((item) => (
            <article className="home-step-card" key={item.step}>
              <span className="home-step-num">{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 4. Adaptive Difficulty & Assessment Standards */}
      <section className="home-shell home-split-panels">
        <div className="home-panel">
          <h3>Adaptive Difficulty Tiers</h3>
          <p className="home-panel-sub">
            Question difficulty automatically scales based on your rolling
            5-attempt average per topic.
          </p>

          <div className="home-tier-list">
            {ADAPTIVE_TIERS.map((row) => (
              <div className="home-tier-row" key={row.tier}>
                <div>
                  <div className="home-tier-name">{row.tier}</div>
                  <div className="home-tier-desc">Recent avg: {row.range}</div>
                </div>
                <span className="home-tier-badge">{row.mix}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="home-panel">
          <h3>Assessment Standards</h3>
          <p className="home-panel-sub">
            Designed to keep practice fair, distraction-free, and measurable.
          </p>

          <ul className="home-standards-list">
            <li>
              <span className="home-standard-tag">FAIR</span>
              <div>
                <strong>Randomized Question Order</strong>
                <span>
                  Questions and options are shuffled per attempt to prevent
                  pattern memorization.
                </span>
              </div>
            </li>
            <li>
              <span className="home-standard-tag">SAFE</span>
              <div>
                <strong>Navigation Protection</strong>
                <span>
                  Active exam guards warn before leaving mid-quiz so progress
                  isn&apos;t lost accidentally.
                </span>
              </div>
            </li>
            <li>
              <span className="home-standard-tag">AI</span>
              <div>
                <strong>Admin-Reviewed Question Bank</strong>
                <span>
                  Local Ollama-generated questions are validated and approved
                  before appearing in quizzes.
                </span>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* 5. Bottom CTA Banner */}
      <section className="home-shell home-cta-banner">
        <div>
          <h2>Ready to test your knowledge?</h2>
          <p>
            Jump into a categorized quiz or review your past attempts in your
            dashboard.
          </p>
        </div>

        <div className="home-cta-actions">
          <Link to="/quizzes" className="home-cta-primary">
            Browse Quizzes
          </Link>
          <Link to="/register" className="home-cta-secondary">
            Create Account
          </Link>
        </div>
      </section>
    </main>
  );
}

export default Home;
