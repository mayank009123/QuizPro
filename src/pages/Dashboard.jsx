import { API_URL } from "../utils/api";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [results, setResults] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    const savedUser = sessionStorage.getItem("quizProUser");

    if (!savedUser) {
      navigate("/login");
      return;
    }

    try {
      setUser(JSON.parse(savedUser));
    } catch (error) {
      console.error("Invalid user session:", error);
      sessionStorage.removeItem("quizProUser");
      navigate("/login");
    }
  }, [navigate]);

  useEffect(() => {
    const fetchStats = async () => {
      const token = sessionStorage.getItem("quizProToken");

      if (!token) {
        setLoadingStats(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/results`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) throw new Error("Failed to load dashboard statistics.");

        const data = await response.json();
        setResults(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Dashboard statistics error:", error);
        setResults([]);
      } finally {
        setLoadingStats(false);
      }
    };

    fetchStats();
  }, []);

  const totalAttempts = results.length;
  const averageScore = totalAttempts
    ? Math.round(
        results.reduce((sum, item) => sum + Number(item.percentage || 0), 0) /
          totalAttempts
      )
    : 0;
  const bestScore = totalAttempts
    ? Math.max(...results.map((item) => Number(item.percentage || 0)))
    : 0;
  const categoriesTried = new Set(
    results.map((item) => item.category).filter(Boolean)
  ).size;

  const sortedResults = useMemo(() => {
    return [...results].sort((a, b) => {
      const aDate = new Date(a.created_at || a.date || 0).getTime();
      const bDate = new Date(b.created_at || b.date || 0).getTime();
      return aDate - bDate;
    });
  }, [results]);

  const weeklyResults = sortedResults.slice(-7);
  const chartData = weeklyResults.length
    ? weeklyResults
    : Array.from({ length: 7 }, (_, index) => ({
        percentage: 0,
        label: `Q${index + 1}`,
      }));

  const categoryData = useMemo(() => {
    const grouped = {};

    results.forEach((item) => {
      const category = item.category || "Other";
      if (!grouped[category]) grouped[category] = { total: 0, count: 0 };
      grouped[category].total += Number(item.percentage || 0);
      grouped[category].count += 1;
    });

    return Object.entries(grouped)
      .map(([category, data]) => ({
        category,
        score: Math.round(data.total / data.count),
        count: data.count,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [results]);

  const recentResults = [...results]
    .sort(
      (a, b) =>
        new Date(b.created_at || b.date || 0).getTime() -
        new Date(a.created_at || a.date || 0).getTime()
    )
    .slice(0, 4);

  const greeting = new Date().getHours() < 12
    ? "Good morning"
    : new Date().getHours() < 18
      ? "Good afternoon"
      : "Good evening";

  const formatDate = (value) => {
    if (!value) return "Recently";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recently";
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  };

  if (!user) return null;

  return (
    <main className="dashboard-page dashboard-v2-page">
      <div className="dashboard-container dashboard-v2-container">
        <section className="dashboard-v2-hero">
          <div className="dashboard-v2-hero-copy">
            <span className="dashboard-v2-eyebrow">YOUR LEARNING OVERVIEW</span>
            <h1>{greeting}, {user.name}! <span>👋</span></h1>
            <p>Track your quiz performance, discover new topics, and keep improving.</p>
          </div>

          <button
            type="button"
            className="dashboard-v2-primary"
            onClick={() => navigate("/quizzes")}
          >
            <span>✦</span>
            Start a Quiz
            <b>→</b>
          </button>
        </section>

        <section className="dashboard-v2-stats" aria-label="Quiz statistics">
          <article className="dashboard-v2-stat stat-purple">
            <div className="dashboard-v2-stat-top">
              <span>Quiz Attempts</span>
              <div className="dashboard-v2-stat-icon">◷</div>
            </div>
            <strong>{loadingStats ? "—" : totalAttempts}</strong>
            <small>All completed attempts</small>
          </article>

          <article className="dashboard-v2-stat stat-green">
            <div className="dashboard-v2-stat-top">
              <span>Average Score</span>
              <div className="dashboard-v2-stat-icon">↗</div>
            </div>
            <strong>{loadingStats ? "—" : `${averageScore}%`}</strong>
            <small>Across all your quizzes</small>
          </article>

          <article className="dashboard-v2-stat stat-amber">
            <div className="dashboard-v2-stat-top">
              <span>Best Score</span>
              <div className="dashboard-v2-stat-icon">★</div>
            </div>
            <strong>{loadingStats ? "—" : `${bestScore}%`}</strong>
            <small>Your personal best</small>
          </article>

          <article className="dashboard-v2-stat stat-blue">
            <div className="dashboard-v2-stat-top">
              <span>Categories Tried</span>
              <div className="dashboard-v2-stat-icon">◈</div>
            </div>
            <strong>{loadingStats ? "—" : categoriesTried}</strong>
            <small>Subjects you've explored</small>
          </article>
        </section>

        <section className="dashboard-v2-main-grid">
          <article className="dashboard-v2-panel dashboard-v2-chart-panel">
            <div className="dashboard-v2-panel-heading">
              <div>
                <span className="dashboard-v2-panel-label">PERFORMANCE</span>
                <h2>Quiz performance</h2>
                <p>Your latest seven quiz scores</p>
              </div>
              <span className="dashboard-v2-panel-badge">Last 7</span>
            </div>

            <div className="dashboard-v2-chart">
              <div className="dashboard-v2-chart-scale">
                <span>100%</span>
                <span>75%</span>
                <span>50%</span>
                <span>25%</span>
                <span>0%</span>
              </div>

              <div className="dashboard-v2-bars">
                {[100, 75, 50, 25, 0].map((line) => (
                  <div
                    key={line}
                    className="dashboard-v2-chart-line"
                    style={{ bottom: `${line}%` }}
                  />
                ))}

                {chartData.map((item, index) => {
                  const score = Math.max(0, Math.min(100, Number(item.percentage || 0)));
                  return (
                    <div className="dashboard-v2-bar-column" key={`${index}-${item.category || "quiz"}`}>
                      <div className="dashboard-v2-bar-value">{score}%</div>
                      <div className="dashboard-v2-bar-track">
                        <div
                          className="dashboard-v2-bar-fill"
                          style={{ height: `${score}%` }}
                        />
                      </div>
                      <span>Q{index + 1}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </article>

          <article className="dashboard-v2-panel dashboard-v2-score-panel">
            <div className="dashboard-v2-panel-heading compact">
              <div>
                <span className="dashboard-v2-panel-label">OVERVIEW</span>
                <h2>Your average</h2>
              </div>
            </div>

            <div
              className="dashboard-v2-score-ring"
              style={{ "--score": `${averageScore}%` }}
            >
              <div>
                <strong>{loadingStats ? "—" : `${averageScore}%`}</strong>
                <span>Average</span>
              </div>
            </div>

            <div className="dashboard-v2-score-note">
              <span className="dashboard-v2-score-dot" />
              {averageScore >= 80
                ? "Excellent consistency"
                : averageScore >= 60
                  ? "You're making good progress"
                  : "Keep practicing to improve"}
            </div>
          </article>
        </section>

        <section className="dashboard-v2-lower-grid">
          <article className="dashboard-v2-panel dashboard-v2-category-panel">
            <div className="dashboard-v2-panel-heading">
              <div>
                <span className="dashboard-v2-panel-label">TOP CATEGORIES</span>
                <h2>Category performance</h2>
              </div>
              <button type="button" onClick={() => navigate("/quizzes")}>
                Explore →
              </button>
            </div>

            {categoryData.length === 0 ? (
              <div className="dashboard-v2-empty-progress">
                <span>◈</span>
                <p>Take a few quizzes to see category performance here.</p>
              </div>
            ) : (
              <div className="dashboard-v2-progress-list">
                {categoryData.map((item) => (
                  <div className="dashboard-v2-progress-row" key={item.category}>
                    <div className="dashboard-v2-progress-meta">
                      <div>
                        <strong>{item.category}</strong>
                        <span>{item.count} quiz{item.count === 1 ? "" : "zes"}</span>
                      </div>
                      <b>{item.score}%</b>
                    </div>
                    <div className="dashboard-v2-progress-track">
                      <div
                        className="dashboard-v2-progress-fill"
                        style={{ width: `${item.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="dashboard-v2-panel dashboard-v2-recent-panel">
            <div className="dashboard-v2-panel-heading">
              <div>
                <span className="dashboard-v2-panel-label">RECENT ACTIVITY</span>
                <h2>Latest attempts</h2>
              </div>
              <button type="button" onClick={() => navigate("/history")}>
                View all →
              </button>
            </div>

            {recentResults.length === 0 ? (
              <div className="dashboard-v2-empty-progress">
                <span>◷</span>
                <p>Your recent quiz attempts will appear here.</p>
              </div>
            ) : (
              <div className="dashboard-v2-recent-list">
                {recentResults.map((item, index) => {
                  const score = Number(item.percentage || 0);
                  return (
                    <div className="dashboard-v2-recent-row" key={`${item.id || index}-${item.category}`}>
                      <div className="dashboard-v2-recent-icon">{score >= 80 ? "✓" : score >= 50 ? "↗" : "!"}</div>
                      <div className="dashboard-v2-recent-copy">
                        <strong>{item.category || "Quiz"}</strong>
                        <span>{formatDate(item.created_at || item.date)}</span>
                      </div>
                      <b className={score >= 80 ? "score-high" : score >= 50 ? "score-mid" : "score-low"}>
                        {score}%
                      </b>
                    </div>
                  );
                })}
              </div>
            )}
          </article>
        </section>

        <section className="dashboard-v2-bottom-banner">
          <div className="dashboard-v2-banner-icon">⚡</div>
          <div>
            <span>READY FOR ANOTHER CHALLENGE?</span>
            <h2>Keep your streak going and learn something new.</h2>
          </div>
          <button type="button" onClick={() => navigate("/quizzes")}>
            Browse Quizzes →
          </button>
        </section>
      </div>
    </main>
  );
}

export default Dashboard;
