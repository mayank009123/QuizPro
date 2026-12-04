import { API_URL } from "../utils/api";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/http";

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    user_id: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    const { user_id, password } = formData;

    if (!user_id || !password) {
      setError(
        "Please enter your User ID and password."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await apiFetch(
        `${API_URL}/auth/login`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            user_id,
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message ||
          "Invalid User ID or password."
        );

        return;
      }


      // ==========================================
      // SAVE LOGGED-IN USER
      // ==========================================

      // The server sets the JWT in a host-only HttpOnly cookie.
      // Keep only display/profile data in this tab's sessionStorage.
      sessionStorage.removeItem("quizProToken");
      sessionStorage.setItem(
        "quizProUser",
        JSON.stringify(data.user)
      );

      // ==========================================
      // REDIRECT BASED ON ROLE
      // ==========================================

      if (data.user.role === "admin") {
        navigate("/admin");
      } else {
        navigate("/dashboard");
      }

    } catch (error) {
      console.error(
        "Login error:",
        error
      );

      setError(
        "Unable to connect to the server."
      );

    } finally {
      setLoading(false);
    }
  };

  const handleOverlayClick = (event) => {
    if (event.target === event.currentTarget) {
      navigate("/");
    }
  };

  return (
    <div className="auth-overlay" onClick={handleOverlayClick}>

      <div className="auth-modal" onClick={(event) => event.stopPropagation()}>

        <div className="auth-header">

          <span className="badge">
            QUIZPRO ACCOUNT
          </span>

          <h1>
            Welcome Back
          </h1>

          <p>
            Login to your QuizPro account
            to continue.
          </p>

        </div>

        <form onSubmit={handleSubmit}>

          <div className="auth-form-group">

            <label htmlFor="user_id">
              User ID
            </label>

            <input
              id="user_id"
              name="user_id"
              type="text"
              value={formData.user_id}
              onChange={handleChange}
              placeholder="Enter your User ID"
              autoComplete="username"
            />

          </div>

          <div className="auth-form-group">

            <label htmlFor="password">
              Password
            </label>

            <div className="password-input-wrapper">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={handleChange}
                placeholder="Enter your password"
                autoComplete="current-password"
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {error && (
            <div className="form-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="primary-btn auth-submit"
            disabled={loading}
          >
            {loading
              ? "Logging In..."
              : "Login →"}
          </button>

        </form>

        <div className="auth-footer">

          <span>
            Don't have an account?
          </span>

          <Link to="/register">
            Create Account
          </Link>

        </div>

      </div>

    </div>
  );
}

export default Login;
