import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import "./AdminResults.css";

function AdminResults() {
  const navigate = useNavigate();

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [deletingAll, setDeletingAll] = useState(false);
  const [error, setError] = useState("");

  // =====================================================
  // FETCH ALL RESULTS
  // =====================================================

  const fetchResults = async () => {
    try {
      const token =
        sessionStorage.getItem("quizProToken");

      if (!token) {
        navigate("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/admin/results`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to load results."
        );
      }

      setResults(data.results || []);
    } catch (error) {
      console.error(
        "Fetch admin results error:",
        error
      );

      setError(
        error.message ||
          "Failed to load results."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, []);

  // =====================================================
  // VIEW RESULT DETAILS
  // =====================================================

  const handleViewDetails = (resultId) => {
    navigate(
      `/history/${resultId}?admin=true`
    );
  };

  // =====================================================
  // DELETE ONE RESULT
  // =====================================================

  const handleDelete = async (resultId) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this quiz result?"
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingId(resultId);
      setError("");

      const token =
        sessionStorage.getItem("quizProToken");

      const response = await fetch(
        `${API_URL}/admin/results/${resultId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to delete result."
        );
      }

      setResults((previousResults) =>
        previousResults.filter(
          (result) =>
            result.id !== resultId
        )
      );
    } catch (error) {
      console.error(
        "Delete result error:",
        error
      );

      setError(
        error.message ||
          "Failed to delete result."
      );
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================================
  // DELETE ALL RESULTS
  // =====================================================

  const handleDeleteAll = async () => {
    if (results.length === 0) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ALL ${results.length} quiz results? This cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingAll(true);
      setError("");

      const token =
        sessionStorage.getItem("quizProToken");

      const response = await fetch(
        `${API_URL}/admin/results`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to delete all results."
        );
      }

      setResults([]);
    } catch (error) {
      console.error(
        "Delete all results error:",
        error
      );

      setError(
        error.message ||
          "Failed to delete all results."
      );
    } finally {
      setDeletingAll(false);
    }
  };

  // =====================================================
  // FORMAT DATE
  // =====================================================

  const formatDate = (date) => {
    if (!date) {
      return "-";
    }

    return new Date(date).toLocaleString();
  };

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <div className="admin-page admin-results-page">
        <div className="admin-loading">
          Loading results...
        </div>
      </div>
    );
  }

  // =====================================================
  // PAGE
  // =====================================================

  return (
    <div className="admin-page admin-results-page">

      {/* =================================================
          HEADER
      ================================================= */}

      <div className="admin-page-header">

        <div className="admin-header-content">

          <span className="admin-badge">
            QUIZPRO ADMIN
          </span>

          <h1>
            All Quiz Results
          </h1>

          <p>
            View and manage all quiz attempts.
          </p>

        </div>

        <button
          type="button"
          className="admin-back-btn"
          onClick={() =>
            navigate("/admin")
          }
        >
          ← Back to Dashboard
        </button>

      </div>

      {/* =================================================
          ERROR
      ================================================= */}

      {error && (
        <div className="admin-error">
          {error}
        </div>
      )}

      {/* =================================================
          TOOLBAR
      ================================================= */}

      <div className="admin-results-toolbar">

        <div className="admin-results-count">

          <span>
            Total Results
          </span>

          <strong>
            {results.length}
          </strong>

        </div>

        <button
          type="button"
          className="delete-all-results-btn"
          onClick={handleDeleteAll}
          disabled={
            results.length === 0 ||
            deletingAll
          }
        >
          {deletingAll
            ? "Deleting..."
            : "🗑 Delete All Results"}
        </button>

      </div>

      {/* =================================================
          RESULTS TABLE
      ================================================= */}

      <div className="admin-results-table-card">

        {results.length === 0 ? (

          <div className="admin-empty">

            <h3>
              No quiz results found
            </h3>

            <p>
              There are currently no quiz results.
            </p>

          </div>

        ) : (

          <div className="admin-results-table-wrapper">

            <table className="admin-results-table">

              <colgroup>

                <col className="col-user-id" />
                <col className="col-name" />
                <col className="col-category" />
                <col className="col-score" />
                <col className="col-total" />
                <col className="col-percentage" />
                <col className="col-date" />
                <col className="col-action" />

              </colgroup>

              <thead>

                <tr>

                  <th>User ID</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Score</th>
                  <th>Total</th>
                  <th>Percentage</th>
                  <th>Date</th>
                  <th>Action</th>

                </tr>

              </thead>

              <tbody>

                {results.map((result) => (

                  <tr key={result.id}>

                    <td>
                      {result.user_id ||
                        "Deleted User"}
                    </td>

                    <td>
                      {result.name ||
                        "Deleted User"}
                    </td>

                    <td>
                      {result.category || "-"}
                    </td>

                    <td className="score-cell">
                      {result.score}
                    </td>

                    <td>
                      {result.total_questions}
                    </td>

                    <td className="percentage-cell">
                      {result.percentage}%
                    </td>

                    <td>
                      {formatDate(
                        result.created_at
                      )}
                    </td>

                    <td className="admin-result-actions">

                      <button
                        type="button"
                        className="history-details-btn"
                        onClick={() =>
                          handleViewDetails(
                            result.id
                          )
                        }
                      >
                        View Details
                      </button>

                      <button
                        type="button"
                        className="admin-result-delete-btn"
                        onClick={() =>
                          handleDelete(
                            result.id
                          )
                        }
                        disabled={
                          deletingId ===
                          result.id
                        }
                      >
                        {deletingId ===
                        result.id
                          ? "Deleting..."
                          : "Delete"}
                      </button>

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

export default AdminResults;