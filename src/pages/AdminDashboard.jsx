import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import "./AdminDashboard.css";

function getStoredUser() {
  const savedUser =
    sessionStorage.getItem("quizProUser");

  if (!savedUser) {
    return null;
  }

  try {
    return JSON.parse(savedUser);
  } catch (error) {
    console.error(
      "Failed to parse stored user:",
      error
    );

    sessionStorage.removeItem(
      "quizProToken"
    );

    sessionStorage.removeItem(
      "quizProUser"
    );

    return null;
  }
}

function AdminDashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    total_users: 0,
    total_results: 0,
  });

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const user = getStoredUser();

  useEffect(() => {
    const token =
      sessionStorage.getItem(
        "quizProToken"
      );

    if (!token || !user) {
      navigate("/login");
      return;
    }

    if (user.role !== "admin") {
      navigate("/dashboard");
      return;
    }

    fetch(
      `${API_URL}/admin/dashboard`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )
      .then(async (response) => {
        const data =
          await response.json();

        if (!response.ok) {
          if (
            response.status === 401 ||
            response.status === 403
          ) {
            sessionStorage.removeItem(
              "quizProToken"
            );

            sessionStorage.removeItem(
              "quizProUser"
            );

            navigate("/login");

            return null;
          }

          throw new Error(
            data.message ||
              "Failed to load dashboard."
          );
        }

        return data;
      })
      .then((data) => {
        if (!data) {
          return;
        }

        setStats({
          total_users:
            data.total_users ?? 0,

          total_results:
            data.total_results ?? 0,
        });

        setLoading(false);
      })
      .catch((err) => {
        console.error(
          "Admin dashboard error:",
          err
        );

        setError(
          err.message ||
            "Failed to load dashboard."
        );

        setLoading(false);
      });
  }, [navigate, user]);

  if (loading) {
    return (
      <main className="admin-page">
        <div className="admin-container">
          <div className="admin-loading">
            Loading admin dashboard...
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="admin-page">
        <div className="admin-container">
          <div className="admin-error">

            <h2>
              Unable to load dashboard
            </h2>

            <p>{error}</p>

            <button
              type="button"
              className="primary-btn"
              onClick={() =>
                window.location.reload()
              }
            >
              Try Again
            </button>

          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-page">

      <div className="admin-container">

        {/* =================================================
            HEADER
            ================================================= */}

        <div className="admin-header">

          <div>

            <span className="badge">
              QUIZPRO ADMIN
            </span>

            <h1>
              Admin Dashboard
            </h1>

            <p>
              Welcome back,{" "}
              {user?.name} 👋
            </p>

          </div>

        </div>


        {/* =================================================
            ADMIN INFORMATION
            ================================================= */}

        <div className="admin-user-card">

          <div className="admin-avatar">

            {user?.name
              ? user.name
                  .charAt(0)
                  .toUpperCase()
              : "A"}

          </div>

          <div>

            <h2>
              {user?.name}
            </h2>

            <p>
              Admin ID:{" "}
              <strong>
                {user?.user_id}
              </strong>
            </p>

            <p>
              {user?.email}
            </p>

          </div>

        </div>


        {/* =================================================
            STATISTICS
            ================================================= */}

        <div className="admin-stats">

          <div className="admin-stat-card">

            <div className="admin-stat-icon">
              👥
            </div>

            <div>

              <span>
                Total Users
              </span>

              <strong>
                {stats.total_users}
              </strong>

            </div>

          </div>


          <div className="admin-stat-card">

            <div className="admin-stat-icon">
              📊
            </div>

            <div>

              <span>
                Quiz Attempts
              </span>

              <strong>
                {stats.total_results}
              </strong>

            </div>

          </div>

        </div>


        {/* =================================================
            ADMIN OVERVIEW
            ================================================= */}

        <section className="admin-overview-card">
          <div className="admin-overview-header">
            <div>
              <span className="admin-overview-kicker">PLATFORM OVERVIEW</span>
              <h2>SmartQuiz activity</h2>
              <p>A quick visual snapshot of your platform.</p>
            </div>
            <div className="admin-overview-chip">Live data</div>
          </div>

          <div className="admin-overview-chart">
            {(() => {
              const maxValue = Math.max(stats.total_users, stats.total_results, 1);
              const bars = [
                { label: "Users", value: stats.total_users, icon: "👥" },
                { label: "Attempts", value: stats.total_results, icon: "📊" },
              ];

              return bars.map((item) => (
                <div className="admin-overview-row" key={item.label}>
                  <div className="admin-overview-row-label">
                    <span className="admin-overview-row-icon">{item.icon}</span>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                  <div className="admin-overview-track">
                    <div
                      className="admin-overview-bar"
                      style={{ width: `${Math.max((item.value / maxValue) * 100, item.value ? 8 : 0)}%` }}
                    />
                  </div>
                </div>
              ));
            })()}
          </div>
        </section>

        {/* =================================================
            MANAGEMENT
            ================================================= */}

        <section className="admin-section">

          <div className="admin-section-heading">

            <span className="badge">
              MANAGEMENT
            </span>

            <h2>
              Admin Management
            </h2>

            <p>
              Manage users, quiz results
              and question content.
            </p>

          </div>


          <div className="admin-management-grid">


            {/* =================================================
                USER MANAGEMENT
                ================================================= */}

            <button
              type="button"
              className="admin-management-card"
              onClick={() =>
                navigate(
                  "/admin/users"
                )
              }
            >

              <div className="admin-management-icon">
                👥
              </div>

              <h3>
                User Management
              </h3>

              <p>
                View and manage registered
                QuizPro users.
              </p>

              <span>
                Manage Users →
              </span>

            </button>


            {/* =================================================
                RESULTS MANAGEMENT
                ================================================= */}

            <button
              type="button"
              className="admin-management-card"
              onClick={() =>
                navigate(
                  "/admin/results"
                )
              }
            >

              <div className="admin-management-icon">
                📈
              </div>

              <h3>
                All Quiz Results
              </h3>

              <p>
                View quiz attempts and
                performance of all users.
              </p>

              <span>
                View Results →
              </span>

            </button>


            {/* =================================================
                QUESTION MANAGEMENT
                ================================================= */}

            <button
              type="button"
              className="admin-management-card"
              onClick={() =>
                navigate(
                  "/admin/questions"
                )
              }
            >

              <div className="admin-management-icon">
                📝
              </div>

              <h3>
                Manage Questions
              </h3>

              <p>
                Manage categories, quizzes
                and individual quiz questions.
              </p>

              <span>
                Manage Questions →
              </span>

            </button>

          </div>

        </section>

      </div>

    </main>
  );
}

export default AdminDashboard;