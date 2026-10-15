import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./AdminUsers.css";

function AdminUsers() {
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadUsers = async () => {
      try {
        const token = sessionStorage.getItem("quizProToken");

        if (!token) {
          navigate("/login");
          return;
        }

        const response = await fetch(
          `${API_URL}/admin/users`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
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
        <div className="admin-error">
          {error}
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