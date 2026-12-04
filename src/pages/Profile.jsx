import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/http";

const Profile = () => {
  const navigate = useNavigate();
  const [profileUser, setProfileUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("quizProUser") || "null");
    } catch {
      return null;
    }
  });
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [form, setForm] = useState({ user_id: "", name: "", email: "" });

  useEffect(() => {
    if (profileUser) {
      setForm({
        user_id: profileUser.user_id || profileUser.userId || "",
        name: profileUser.name || "",
        email: profileUser.email || "",
      });
    }
  }, [profileUser]);

  const savedUser = sessionStorage.getItem("quizProUser");

  let user = profileUser;

  if (!user) {
    try {
      user = savedUser ? JSON.parse(savedUser) : null;
    } catch {
      user = null;
    }
  }

  if (!user) {
    return (
      <main className="profile-page">
        <div className="profile-container">
          <div className="profile-empty">
            <div className="profile-empty-icon">👤</div>

            <span className="profile-page-label">
              ACCOUNT
            </span>

            <h2>Profile Not Found</h2>

            <p>
              Your profile information is not available.
              Please log in again.
            </p>

            <button
              type="button"
              className="profile-primary-btn"
              onClick={() => navigate("/login")}
            >
              Go to Login
            </button>
          </div>
        </div>
      </main>
    );
  }

  const displayName = user.name || "QuizPro User";
  const firstLetter = displayName.charAt(0).toUpperCase();

  const role =
    user.role === "admin"
      ? "Administrator"
      : "Student";

  return (
    <main className="profile-page">
      <div className="profile-container">

        {/* ================================
            PAGE HEADER
        ================================= */}

        <div className="profile-page-header">
          <div>
            <span className="profile-page-label">
              ACCOUNT PROFILE
            </span>

            <h1>My Profile</h1>

            <p>
              Manage and view your QuizPro account
              information.
            </p>
          </div>

          <div className="profile-header-actions">
            <button
              type="button"
              className="profile-back-btn"
              onClick={() => navigate("/dashboard")}
            >
              ← Dashboard
            </button>
          </div>
        </div>

        {/* ================================
            PROFILE HERO
        ================================= */}

        <section className="profile-hero">

          <div className="profile-avatar">
            {firstLetter}
          </div>

          <div className="profile-hero-content">
            <span className="profile-small-label">
              MY PROFILE
            </span>

            <h2>{displayName}</h2>

            <p>
              {user.email || "No email available"}
            </p>

            <div className="profile-status-row">

              <span className="profile-role-badge">
                {role}
              </span>

              <span className="profile-active-badge">
                <span className="profile-status-dot"></span>
                Active Account
              </span>

            </div>
          </div>

          <div className="profile-hero-badge">
            <span>✓</span>
            Verified
          </div>

        </section>

        {/* ================================
            ACCOUNT OVERVIEW
        ================================= */}

        <section className="profile-section">

          <div className="profile-section-heading">

            <div className="profile-section-icon">
              👤
            </div>

            <div>
              <h2>Account Information</h2>

              <p>
                Your registered QuizPro account
                information
              </p>
            </div>

          </div>

          <div className="profile-info-grid">

            <div className="profile-info-card">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  User ID
                </span>

                <span className="profile-info-mini-icon">
                  #
                </span>
              </div>

              <span className="profile-info-value">
                {user.user_id ||
                  user.userId ||
                  "Not available"}
              </span>

            </div>

            <div className="profile-info-card">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  Full Name
                </span>

                <span className="profile-info-mini-icon">
                  A
                </span>
              </div>

              <span className="profile-info-value">
                {user.name || "Not available"}
              </span>

            </div>

            <div className="profile-info-card profile-info-wide">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  Email Address
                </span>

                <span className="profile-info-mini-icon">
                  @
                </span>
              </div>

              <span className="profile-info-value profile-email">
                {user.email || "Not available"}
              </span>

            </div>

            <div className="profile-info-card">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  Account Role
                </span>

                <span className="profile-info-mini-icon">
                  ◈
                </span>
              </div>

              <span className="profile-info-value">
                {role}
              </span>

            </div>

            <div className="profile-info-card">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  Account Status
                </span>

                <span className="profile-info-mini-icon profile-success-icon">
                  ✓
                </span>
              </div>

              <span className="profile-info-value profile-account-status">
                <span className="profile-status-dot"></span>
                Active
              </span>

            </div>

            <div className="profile-info-card">

              <div className="profile-info-card-top">
                <span className="profile-info-label">
                  Account ID
                </span>

                <span className="profile-info-mini-icon">
                  ID
                </span>
              </div>

              <span className="profile-info-value">
                {user.id || "Not available"}
              </span>

            </div>

          </div>

        </section>

        {/* ================================
            ACCOUNT STATUS
        ================================= */}

        <section className="profile-status-card">

          <div className="profile-status-card-icon">
            ✓
          </div>

          <div className="profile-status-card-content">
            <span className="profile-status-card-label">
              ACCOUNT STATUS
            </span>

            <h3>
              Your account is active
            </h3>

            <p>
              Your QuizPro account is currently
              active and ready to use.
            </p>
          </div>

          <span className="profile-status-pill">
            Active
          </span>

        </section>

        {/* ================================
            PROFILE OPTIONS
        ================================= */}

        <section className="profile-section profile-options-section">

          <div className="profile-section-heading">

            <div className="profile-section-icon">
              ⚙
            </div>

            <div>
              <h2>Profile Options</h2>

              <p>
                Additional account features
              </p>
            </div>

            {!isEditing && (
              <button
                type="button"
                className="profile-edit-btn"
                onClick={() => {
                  setMessage("");
                  setForm({
                    user_id: user.user_id || user.userId || "",
                    name: user.name || "",
                    email: user.email || "",
                  });
                  setIsEditing(true);
                }}
              >
                ✎ Edit Profile
              </button>
            )}

          </div>

          {message && (
            <div className={`profile-edit-message ${messageType === "error" ? "is-error" : "is-success"}`} role="status">
              {message}
            </div>
          )}

          {isEditing ? (
            <form
              className="profile-edit-form"
              onSubmit={async (event) => {
                event.preventDefault();
                setSaving(true);
                setMessage("");
                try {
                  const hasSession = Boolean(sessionStorage.getItem("quizProUser"));
                  if (!hasSession) {
                    throw new Error("Your session has expired. Please log in again.");
                  }
                  const response = await apiFetch(`${API_URL}/profile`, {
                    method: "PUT",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      user_id: form.user_id,
                      name: form.name,
                      email: form.email,
                    }),
                  });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok) {
                    throw new Error(data.message || "Unable to update profile.");
                  }
                  const updatedUser = {
                    ...user,
                    ...data.user,
                    role: data.user?.role || user?.role || "user",
                  };
                  sessionStorage.setItem("quizProUser", JSON.stringify(updatedUser));
                  setProfileUser(updatedUser);
                  setForm({
                    user_id: updatedUser.user_id || "",
                    name: updatedUser.name || "",
                    email: updatedUser.email || "",
                  });
                  setMessageType("success");
                  setMessage(data.message || "Profile updated successfully.");
                  setIsEditing(false);
                } catch (error) {
                  setMessageType("error");
                  setMessage(error.message || "Unable to update profile.");
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div className="profile-edit-form-grid">
                <label className="profile-edit-field">
                  User ID
                  <input
                    type="text"
                    value={form.user_id}
                    onChange={(event) => setForm({ ...form, user_id: event.target.value })}
                    maxLength={50}
                    autoComplete="username"
                    required
                  />
                </label>
                <label className="profile-edit-field">
                  Full Name
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    maxLength={100}
                    autoComplete="name"
                    required
                  />
                </label>
                <label className="profile-edit-field profile-edit-field-wide">
                  Email Address
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    maxLength={254}
                    autoComplete="email"
                    required
                  />
                </label>
              </div>
              <p className="profile-edit-note">Only your User ID, name, and email can be changed here. Your password and account role are not changed.</p>
              <div className="profile-edit-form-actions">
                <button type="button" className="profile-edit-cancel-btn" onClick={() => { setIsEditing(false); setMessage(""); }} disabled={saving}>Cancel</button>
                <button type="submit" className="profile-edit-save-btn" disabled={saving}>
                  {saving ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-coming-soon">
              <div className="profile-coming-icon">✎</div>
              <div>
                <h3>Keep your account information up to date</h3>
                <p>Use Edit Profile to update your User ID, name, or email address. Your password and account role remain unchanged.</p>
              </div>
            </div>
          )}

        </section>

        {/* ================================
            FOOTER ACTION
        ================================= */}

        <div className="profile-footer-action">

          <button
            type="button"
            className="profile-dashboard-btn"
            onClick={() => navigate("/dashboard")}
          >
            ← Back to Dashboard
          </button>

        </div>

      </div>
    </main>
  );
};

export default Profile;