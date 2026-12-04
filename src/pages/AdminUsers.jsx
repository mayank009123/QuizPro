import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminUsers.css";
import { apiFetch } from "../utils/http";

function AdminUsers() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadUsers = async () => {
      try {
        const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

        if (!hasSession) {
          navigate("/login");
          return;
        }

        const response = await apiFetch(
          `${API_URL}/admin/users`,
          {
            headers: {
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            sessionStorage.removeItem("quizProUser");
            navigate("/login");
            return;
          }

          throw new Error(
            data.message || "Failed to load users."
          );
        }

        if (!cancelled) {
          setUsers(data.users || []);
        }
      } catch (error) {
        console.error(
          "Fetch admin users error:",
          error
        );

        if (!cancelled) {
          setError(error.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadUsers();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const formatDate = (date) => {
    if (!date) {
      return "-";
    }

    return new Date(date).toLocaleString();
  };

  if (loading) {
    return (
      <div className="admin-page">
        <div className="admin-loading">
          Loading users...
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">

      <div className="admin-page-header">

        <div className="admin-header-content">
          <span className="admin-badge">
            QUIZPRO ADMIN
          </span>

          <h1>
            Manage Users
          </h1>

          <p>
            View and manage registered QuizPro users.
          </p>
        </div>

        <button
          type="button"
          className="admin-back-btn"
          onClick={() => navigate("/admin")}
        >
          ← Back to Dashboard
        </button>

      </div>

      {error && (
        <div className="admin-toast-container" role="status" aria-live="polite">
          <div className="admin-toast admin-toast-error">
            <span className="admin-toast-icon">✕</span>
            <div className="admin-toast-body">
              <strong>Error</strong>
              <p>{error}</p>
            </div>
            <button
              type="button"
              className="admin-toast-close"
              onClick={() => setError("")}
              aria-label="Close notification"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div className="admin-results-toolbar">

        <div className="admin-results-count">
          <span>
            Total Users
          </span>

          <strong>
            {users.length}
          </strong>
        </div>

      </div>

      <div className="admin-table-card">

        {users.length === 0 ? (

          <div className="admin-empty">
            <h3>
              No users found
            </h3>

            <p>
              There are currently no registered users.
            </p>
          </div>

        ) : (

          <div className="admin-table-wrapper">

            <table className="admin-table">

              <thead>
                <tr>
                  <th>ID</th>
                  <th>User ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Registered</th>
                </tr>
              </thead>

              <tbody>

                {users.map((user) => (

                  <tr key={user.id}>

                    <td>
                      #{user.id}
                    </td>

                    <td>
                      <Link
                        to={`/admin/users/${user.id}`}
                        className="admin-user-id-link"
                      >
                        {user.user_id}
                      </Link>
                    </td>

                    <td>
                      {user.name}
                    </td>

                    <td>
                      {user.email}
                    </td>

                    <td>
                      {user.role === "admin" ? (
                        <span className="role-badge admin-role">
                          ADMIN
                        </span>
                      ) : (
                        <span className="role-badge user-role">
                          USER
                        </span>
                      )}
                    </td>

                    <td>
                      {formatDate(user.created_at)}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}

      </div>

    </div>
  );
}

export default AdminUsers;