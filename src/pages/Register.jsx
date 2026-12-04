import { API_URL } from "../utils/api";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/http";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    user_id: "",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false);
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    const {
      user_id,
      name,
      email,
      password,
      confirmPassword,
    } = formData;

    if (
      !user_id ||
      !name ||
      !email ||
      !password ||
      !confirmPassword
    ) {
      setError("Please fill in all fields.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 12) {
      setError(
        "Password must be at least 12 characters."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await apiFetch(
        `${API_URL}/auth/register`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            user_id,
            name,
            email,
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(
          data.message || "Registration failed."
        );
        return;
      }


      /*
       * Save the logged-in user information.
       */
      // The server sets the JWT in a host-only HttpOnly cookie.
      // Keep only display/profile data in this tab's sessionStorage.
      sessionStorage.removeItem("quizProToken");
      sessionStorage.setItem(
        "quizProUser",
        JSON.stringify(data.user)
      );

      setMessage(
        "Account created successfully! Redirecting to dashboard..."
      );

      /*
       * Clear the form.
       */
      setFormData({
        user_id: "",
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      });

      /*
       * Go directly to dashboard.
       */
      setTimeout(() => {
        navigate("/dashboard");
      }, 1000);

    } catch (error) {
      console.error(
        "Registration error:",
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

          <h1>Create Account</h1>

          <p>
            Create your QuizPro account to start
            taking quizzes.
          </p>

        </div>

        <form onSubmit={handleSubmit}>

          {/* User ID */}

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
              placeholder="Choose a unique User ID"
            />

            <small>
              This ID must be unique.
            </small>

          </div>

          {/* Full Name */}

          <div className="auth-form-group">

            <label htmlFor="name">
              Full Name
            </label>

            <input
              id="name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your name"
            />

          </div>

          {/* Email */}

          <div className="auth-form-group">

            <label htmlFor="email">
              Email
            </label>

            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
            />

          </div>

          {/* Password */}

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
                placeholder="Minimum 12 characters"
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

          {/* Confirm Password */}

          <div className="auth-form-group">

            <label htmlFor="confirmPassword">
              Confirm Password
            </label>

            <div className="password-input-wrapper">
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={
                  showConfirmPassword
                    ? "text"
                    : "password"
                }
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Enter password again"
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() =>
                  setShowConfirmPassword(
                    (previous) => !previous
                  )
                }
                aria-label={
                  showConfirmPassword
                    ? "Hide password"
                    : "Show password"
                }
              >
                {showConfirmPassword ? "🙈" : "👁️"}
              </button>
            </div>

          </div>

          {/* Error */}

          {error && (
            <div className="form-error">
              {error}
            </div>
          )}

          {/* Success */}

          {message && (
            <div className="form-success">
              {message}
            </div>
          )}

          {/* Button */}

          <button
            type="submit"
            className="primary-btn auth-submit"
            disabled={loading}
          >
            {loading
              ? "Creating Account..."
              : "Create Account →"}
          </button>

        </form>

        <div className="auth-footer">

          <span>
            Already have an account?
          </span>

          <Link to="/login">
            Login
          </Link>

        </div>

      </div>

    </div>
  );
}

export default Register;
