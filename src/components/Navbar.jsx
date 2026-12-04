import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import quizProLogo from "../assets/project-logo.png";
import { API_URL } from "../utils/api";
import { apiFetch } from "../utils/http";

function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("quizProTheme") === "dark";
  });

  useEffect(() => {
    const savedUser = sessionStorage.getItem("quizProUser");

    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch {
        setUser(null);
      }
    } else {
      setUser(null);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark-mode");
      localStorage.setItem("quizProTheme", "dark");
    } else {
      document.documentElement.classList.remove("dark-mode");
      localStorage.setItem("quizProTheme", "light");
    }
  }, [darkMode]);

  const isLoggedIn = !!user;
  const isAdmin = isLoggedIn && user.role === "admin";
  const isQuizPage = location.pathname.startsWith("/quiz/");

  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    const confirmLogout = window.confirm("Are you sure you want to logout?");

    if (!confirmLogout) return;

    try {
      await apiFetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });
    } catch {
      // Ignore network errors so the user is always safely logged out locally
    }

    sessionStorage.removeItem("quizProToken");
    sessionStorage.removeItem("quizProUser");
    localStorage.removeItem("user");

    setUser(null);
    navigate("/");
  };

  const handleNavigation = (event) => {
    if (!isQuizPage) return;

    event.preventDefault();
    alert("Please complete the quiz before leaving this page.");
  };

  const toggleTheme = () => {
    setDarkMode((previous) => !previous);
  };

  /* =====================================================
     LOGGED OUT — PUBLIC NAVBAR
     ===================================================== */
  if (!isLoggedIn) {
    return (
      <nav className="public-navbar">
        <Link to="/" className="public-logo">
          <img
            src={quizProLogo}
            alt="SmartQuiz"
            className="quizpro-logo-image"
          />
        </Link>

        <div className="public-nav-links">
          <Link to="/" className={isActive("/") ? "public-nav-active" : ""}>
            Home
          </Link>

          <Link
            to="/quizzes"
            className={isActive("/quizzes") ? "public-nav-active" : ""}
          >
            Quizzes
          </Link>

          <Link
            to="/history"
            className={isActive("/history") ? "public-nav-active" : ""}
          >
            History
          </Link>

          <Link to="/login" className="public-login-btn">
            Login
          </Link>

          <Link to="/register" className="public-register-btn">
            Create Account
          </Link>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label="Toggle dark mode"
          >
            <span>{darkMode ? "☀️" : "🌙"}</span>
          </button>
        </div>
      </nav>
    );
  }

  /* =====================================================
     ADMIN — SIDEBAR ONLY
     ===================================================== */
  if (isAdmin) {

  return (
    <div
      className={`admin-sidebar-wrapper ${sidebarOpen ? "open" : "closed"}`}
      onMouseEnter={() => setSidebarOpen(true)}
      onMouseLeave={() => setSidebarOpen(false)}
    >
      <div className="sidebar-hover-zone" />
      <aside className="sidebar">
    
        <div className="sidebar-top">
          <Link to="/admin" className="sidebar-logo">
            <img
              src={quizProLogo}
              alt="SmartQuiz"
              className="quizpro-logo-image"
            />
          </Link>

          <div className="sidebar-divider" />

          <div className="sidebar-section-title">ADMIN</div>

          <Link
            to="/admin"
            className={`sidebar-link ${
              isActive("/admin") ? "sidebar-link-active" : ""
            }`}
          >
            <span className="sidebar-icon">▦</span>
            <span>Dashboard</span>
          </Link>

          <Link
            to="/admin/results"
            className={`sidebar-link ${
              isActive("/admin/results") ? "sidebar-link-active" : ""
            }`}
          >
            <span className="sidebar-icon">▤</span>
            <span>All Results</span>
          </Link>

          <Link
            to="/admin/users"
            className={`sidebar-link ${
              isActive("/admin/users") ? "sidebar-link-active" : ""
            }`}
          >
            <span className="sidebar-icon">♙</span>
            <span>Manage Users</span>
          </Link>

          <Link
            to="/admin/questions"
            className={`sidebar-link ${
              isActive("/admin/questions") ? "sidebar-link-active" : ""
            }`}
          >
            <span className="sidebar-icon">?</span>
            <span>Questions</span>
          </Link>
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-theme-button"
            onClick={toggleTheme}
          >
            <span className="sidebar-icon">{darkMode ? "☀" : "☾"}</span>
            <span>{darkMode ? "Light Mode" : "Dark Mode"}</span>
            <span className="theme-switch-indicator">
              {darkMode ? "ON" : "OFF"}
            </span>
          </button>

          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
            </div>

            <div className="sidebar-user-info">
              <strong>{user?.name || "Administrator"}</strong>
              <span>Administrator</span>
            </div>
          </div>

          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <span>↪</span>
            Logout
          </button>
        </div>
      </aside>
    </div>
    );
  }

  /* =====================================================
     NORMAL USER — FULL WIDTH TOP NAVBAR
     ===================================================== */
  return (
    <header className="user-navbar">
      <div className="user-navbar-inner">
        <Link
          to="/dashboard"
          className="user-navbar-brand"
          onClick={handleNavigation}
        >
          <img
            src={quizProLogo}
            alt="SmartQuiz"
            className="quizpro-logo-image"
          />
        </Link>

        <nav className="user-navbar-links" aria-label="Main navigation">
          <Link
            to="/dashboard"
            onClick={handleNavigation}
            className={isActive("/dashboard") ? "user-nav-active" : ""}
          >
            <span>⌂</span>
            Dashboard
          </Link>

          <Link
            to="/quizzes"
            onClick={handleNavigation}
            className={isActive("/quizzes") ? "user-nav-active" : ""}
          >
            <span>✎</span>
            Quizzes
          </Link>

          <Link
            to="/history"
            onClick={handleNavigation}
            className={
              isActive("/history") || location.pathname.startsWith("/history/")
                ? "user-nav-active"
                : ""
            }
          >
            <span>◷</span>
            History
          </Link>

          <Link
            to="/profile"
            onClick={handleNavigation}
            className={isActive("/profile") ? "user-nav-active" : ""}
          >
            <span>♙</span>
            Profile
          </Link>
        </nav>

        <div className="user-navbar-actions">
          <button
            type="button"
            className="user-theme-button"
            onClick={toggleTheme}
            title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            aria-label="Toggle dark mode"
          >
            {darkMode ? "☀" : "☾"}
          </button>

          <div className="user-navbar-profile">
            <div className="user-navbar-avatar">
              {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
            </div>

            <div className="user-navbar-profile-text">
              <strong>{user?.name || "QuizPro User"}</strong>
              <span>{user?.email || "Student"}</span>
            </div>
          </div>

          <button
            type="button"
            className="user-navbar-logout"
            onClick={() => {
              if (isQuizPage) {
                alert("Please complete the quiz before leaving this page.");
                return;
              }

              handleLogout();
            }}
            title="Logout"
            aria-label="Logout"
          >
            ↪
          </button>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
