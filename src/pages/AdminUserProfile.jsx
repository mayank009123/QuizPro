import { API_URL } from "../utils/api";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../utils/http";

function AdminUserProfile() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [user, setUser] = useState(null);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Edit Profile
    const [editing, setEditing] = useState(false);

    const [formData, setFormData] = useState({
        user_id: "",
        name: "",
        email: "",
    });

    const [saving, setSaving] = useState(false);

    // Reset Password
    const [resettingPassword, setResettingPassword] = useState(false);

    const [passwordData, setPasswordData] = useState({
        newPassword: "",
        confirmPassword: "",
    });

    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [passwordSaving, setPasswordSaving] = useState(false);

    // Enable / Disable
    const [statusSaving, setStatusSaving] = useState(false);

    // Delete User
    const [deletingUser, setDeletingUser] = useState(false);

    // Quiz Activity
    const [quizActivity, setQuizActivity] = useState({
        totalTests: 0,
        lastTest: null,
        lastTestTaken: null,
    });

    // Toast
    const [successMessage, setSuccessMessage] = useState("");

    // =====================================================
    // SUCCESS TOAST AUTO HIDE
    // =====================================================

    useEffect(() => {
        if (!successMessage) {
            return;
        }

        const timer = setTimeout(() => {
            setSuccessMessage("");
        }, 4000);

        return () => {
            clearTimeout(timer);
        };
    }, [successMessage]);

    // =====================================================
    // LOAD USER PROFILE
    // =====================================================

    useEffect(() => {
        const fetchUserProfile = async () => {
            try {
                setLoading(true);
                setError("");

                const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

                if (!hasSession) {
                    navigate("/login");
                    return;
                }

                const response = await apiFetch(
                    `${API_URL}/admin/users/${id}`,
                    {
                        headers: {
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Failed to load user profile."
                    );
                }

                setUser(data.user);

                setFormData({
                    user_id: data.user.user_id || "",
                    name: data.user.name || "",
                    email: data.user.email || "",
                });

                setQuizActivity({
                    totalTests: data.totalTests || 0,
                    lastTest: data.lastTest || null,
                    lastTestTaken:
                        data.lastTestTaken || null,
                });
            } catch (error) {
                console.error(
                    "Load user profile error:",
                    error
                );

                setError(error.message);
            } finally {
                setLoading(false);
            }
        };

        fetchUserProfile();
    }, [id, navigate]);

    // =====================================================
    // CHECK WHETHER TARGET ACCOUNT IS ADMIN
    // =====================================================

    const isAdmin = user?.role === "admin";

    // =====================================================
    // EDIT PROFILE
    // =====================================================

    const handleEditClick = () => {
        if (isAdmin) {
            setError(
                "Admin accounts cannot be modified from user management."
            );
            return;
        }

        setError("");
        setSuccessMessage("");

        setFormData({
            user_id: user.user_id || "",
            name: user.name || "",
            email: user.email || "",
        });

        setEditing(true);
    };

    const handleFormChange = (event) => {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSaveProfile = async (event) => {
        event.preventDefault();

        if (isAdmin) {
            setError(
                "Admin accounts cannot be modified from user management."
            );
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccessMessage("");

            const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

            if (!hasSession) {
                navigate("/login");
                return;
            }

            const response = await apiFetch(
                `${API_URL}/admin/users/${id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        user_id: formData.user_id,
                        name: formData.name,
                        email: formData.email,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Failed to update user profile."
                );
            }

            setUser(data.user);

            setFormData({
                user_id: data.user.user_id || "",
                name: data.user.name || "",
                email: data.user.email || "",
            });

            setEditing(false);

            setSuccessMessage(
                "User profile updated successfully."
            );
        } catch (error) {
            console.error(
                "Update profile error:",
                error
            );

            setError(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleCancelEdit = () => {
        setEditing(false);
        setError("");

        setFormData({
            user_id: user.user_id || "",
            name: user.name || "",
            email: user.email || "",
        });
    };

    // =====================================================
    // RESET PASSWORD
    // =====================================================

    const handlePasswordChange = (event) => {
        const { name, value } = event.target;

        setPasswordData((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleResetPassword = async (event) => {
        event.preventDefault();

        if (isAdmin) {
            setError(
                "Admin accounts cannot be reset from user management."
            );
            return;
        }

        try {
            setPasswordSaving(true);
            setError("");
            setSuccessMessage("");

            if (
                !passwordData.newPassword ||
                !passwordData.confirmPassword
            ) {
                throw new Error(
                    "New password and confirmation are required."
                );
            }

            if (
                passwordData.newPassword !==
                passwordData.confirmPassword
            ) {
                throw new Error(
                    "Passwords do not match."
                );
            }

            if (passwordData.newPassword.length < 12) {
                throw new Error(
                    "Password must be at least 12 characters long."
                );
            }

            const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

            if (!hasSession) {
                navigate("/login");
                return;
            }

            const response = await apiFetch(
                `${API_URL}/admin/users/${id}/password`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        newPassword:
                            passwordData.newPassword,
                        confirmPassword:
                            passwordData.confirmPassword,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Failed to reset password."
                );
            }

            setPasswordData({
                newPassword: "",
                confirmPassword: "",
            });

            setShowNewPassword(false);
            setShowConfirmPassword(false);

            setResettingPassword(false);

            setSuccessMessage(
                "Password updated successfully."
            );
        } catch (error) {
            console.error(
                "Reset password error:",
                error
            );

            setError(error.message);
        } finally {
            setPasswordSaving(false);
        }
    };

    const handleCancelPasswordReset = () => {
        setResettingPassword(false);
        setError("");
        setShowNewPassword(false);
        setShowConfirmPassword(false);

        setPasswordData({
            newPassword: "",
            confirmPassword: "",
        });
    };

    // =====================================================
    // ENABLE / DISABLE USER
    // =====================================================

    const handleToggleStatus = async () => {
        if (!user) {
            return;
        }

        if (isAdmin) {
            setError(
                "Admin accounts cannot be disabled from user management."
            );
            return;
        }

        const newStatus =
            user.status === "disabled"
                ? "active"
                : "disabled";

        const actionText =
            newStatus === "disabled"
                ? "disable"
                : "enable";

        const confirmed = window.confirm(
            `Are you sure you want to ${actionText} ${user.name}'s account?`
        );

        if (!confirmed) {
            return;
        }

        try {
            setStatusSaving(true);
            setError("");
            setSuccessMessage("");

            const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

            if (!hasSession) {
                navigate("/login");
                return;
            }

            const response = await apiFetch(
                `${API_URL}/admin/users/${id}/status`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        status: newStatus,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Failed to update account status."
                );
            }

            setUser(data.user);

            setSuccessMessage(
                newStatus === "disabled"
                    ? "User account disabled successfully."
                    : "User account enabled successfully."
            );
        } catch (error) {
            console.error(
                "Update account status error:",
                error
            );

            setError(error.message);
        } finally {
            setStatusSaving(false);
        }
    };

    // =====================================================
    // DELETE USER
    // =====================================================

    const handleDeleteUser = async () => {
        if (!user) {
            return;
        }

        if (isAdmin) {
            setError(
                "Admin accounts cannot be deleted from user management."
            );
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to permanently delete ${user.name}'s account? This action cannot be undone.`
        );

        if (!confirmed) {
            return;
        }

        try {
            setDeletingUser(true);
            setError("");
            setSuccessMessage("");

            const hasSession = Boolean(sessionStorage.getItem("quizProUser"));

            if (!hasSession) {
                navigate("/login");
                return;
            }

            const response = await apiFetch(
                `${API_URL}/admin/users/${id}`,
                {
                    method: "DELETE",
                    headers: {
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Failed to delete user."
                );
            }

            alert("User deleted successfully.");

            navigate("/admin/users");
        } catch (error) {
            console.error(
                "Delete user error:",
                error
            );

            setError(error.message);
        } finally {
            setDeletingUser(false);
        }
    };

    // =====================================================
    // FORMAT DATE
    // =====================================================

    const formatDate = (dateValue) => {
        if (!dateValue) {
            return "Never";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "Never";
        }

        return date.toLocaleString();
    };

    // =====================================================
    // LOADING
    // =====================================================

    if (loading) {
        return (
            <div className="admin-user-profile-page">
                <div className="admin-profile-card">
                    <div
                        style={{
                            padding: "40px",
                            textAlign: "center",
                            color: "#64748b",
                            fontWeight: 600,
                        }}
                    >
                        Loading user profile...
                    </div>
                </div>
            </div>
        );
    }

    // =====================================================
    // USER NOT FOUND
    // =====================================================

    if (!user) {
        return (
            <div className="admin-user-profile-page">
                <div className="admin-profile-card">
                    <div
                        style={{
                            padding: "40px",
                            textAlign: "center",
                        }}
                    >
                        <h2
                            style={{
                                marginBottom: "10px",
                                color: "#1e293b",
                            }}
                        >
                            User Not Found
                        </h2>

                        <p
                            style={{
                                color: "#64748b",
                                marginBottom: "20px",
                            }}
                        >
                            {error ||
                                "The requested user could not be found."}
                        </p>

                        <button
                            type="button"
                            className="profile-action-btn"
                            onClick={() =>
                                navigate("/admin/users")
                            }
                        >
                            Back to Manage Users
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="admin-user-profile-page">

            {/* ================================================= */}
            {/* HEADER */}
            {/* ================================================= */}

            <div className="admin-user-profile-header">

                <div className="admin-user-profile-heading">

                    <div className="admin-user-avatar">
                        {user.name
                            ? user.name
                                .charAt(0)
                                .toUpperCase()
                            : "U"}
                    </div>

                    <div>
                        <h1>{user.name}</h1>

                        <p>
                            User ID: {user.user_id}
                            &nbsp; • &nbsp;
                            Unique-ID: {user.id}
                        </p>
                    </div>

                </div>

                <button
                    type="button"
                    className="admin-back-btn"
                    onClick={() =>
                        navigate("/admin/users")
                    }
                >
                    ← Back to Users
                </button>

            </div>

            {/* ================================================= */}
            {/* FLOATING TOAST NOTIFICATIONS */}
            {/* ================================================= */}

            {(error || successMessage) && (
                <div className="admin-toast-container" role="status" aria-live="polite">
                    {error && user && (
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
                    )}

                    {successMessage && (
                        <div className="admin-toast admin-toast-success">
                            <span className="admin-toast-icon">✓</span>
                            <div className="admin-toast-body">
                                <strong>Success</strong>
                                <p>{successMessage}</p>
                            </div>
                            <button
                                type="button"
                                className="admin-toast-close"
                                onClick={() => setSuccessMessage("")}
                                aria-label="Close notification"
                            >
                                ×
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ================================================= */}
            {/* USER INFORMATION */}
            {/* ================================================= */}

            <div className="admin-profile-card">

                <div className="admin-profile-card-header">

                    <div>
                        <h2>User Information</h2>

                        <p>
                            Basic account information and
                            current status.
                        </p>
                    </div>

                    <span
                        className={`profile-status ${
                            user.status === "disabled"
                                ? "disabled"
                                : "active"
                        }`}
                    >
                        {user.status === "disabled"
                            ? "Disabled"
                            : "Active"}
                    </span>

                </div>

                {!editing ? (
                    <>
                        <div className="admin-profile-info-grid">

                            <div className="profile-info-item">
                                <span>User ID</span>
                                <strong>
                                    {user.user_id}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Name</span>
                                <strong>
                                    {user.name}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Email</span>
                                <strong>
                                    {user.email}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Role</span>
                                <strong>
                                    {user.role}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Account Status</span>

                                <strong
                                    className={
                                        user.status ===
                                        "disabled"
                                            ? "text-disabled"
                                            : "text-active"
                                    }
                                >
                                    {user.status ===
                                    "disabled"
                                        ? "Disabled"
                                        : "Active"}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Created</span>

                                <strong>
                                    {formatDate(
                                        user.created_at
                                    )}
                                </strong>
                            </div>

                            <div className="profile-info-item">
                                <span>Last Login</span>

                                <strong>
                                    {formatDate(
                                        user.last_login
                                    )}
                                </strong>
                            </div>

                        </div>

                        {!isAdmin && (
                            <div className="profile-action-section">

                                <div>
                                    <h3>
                                        Edit Profile
                                    </h3>

                                    <p>
                                        Update the user's
                                        username, name, or
                                        email address.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="profile-action-btn"
                                    onClick={
                                        handleEditClick
                                    }
                                >
                                    Edit Profile
                                </button>

                            </div>
                        )}
                    </>
                ) : (
                    <form
                        className="admin-profile-edit-form"
                        onSubmit={handleSaveProfile}
                    >

                        <div className="profile-form-grid">

                            <div className="profile-form-group">

                                <label htmlFor="user_id">
                                    User ID
                                </label>

                                <input
                                    id="user_id"
                                    name="user_id"
                                    type="text"
                                    value={
                                        formData.user_id
                                    }
                                    onChange={
                                        handleFormChange
                                    }
                                    required
                                />

                            </div>

                            <div className="profile-form-group">

                                <label htmlFor="name">
                                    Name
                                </label>

                                <input
                                    id="name"
                                    name="name"
                                    type="text"
                                    value={
                                        formData.name
                                    }
                                    onChange={
                                        handleFormChange
                                    }
                                    required
                                />

                            </div>

                            <div className="profile-form-group profile-email-field">

                                <label htmlFor="email">
                                    Email
                                </label>

                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    value={
                                        formData.email
                                    }
                                    onChange={
                                        handleFormChange
                                    }
                                    required
                                />

                            </div>

                        </div>

                        <div className="profile-form-actions">

                            <button
                                type="button"
                                className="profile-cancel-btn"
                                onClick={
                                    handleCancelEdit
                                }
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="profile-save-btn"
                                disabled={saving}
                            >
                                {saving
                                    ? "Saving..."
                                    : "Save Changes"}
                            </button>

                        </div>

                    </form>
                )}

            </div>

            {/* ================================================= */}
            {/* PASSWORD MANAGEMENT */}
            {/* ONLY FOR NORMAL USERS */}
            {/* ================================================= */}

            {!isAdmin && (
                <div className="admin-profile-card">

                    <div className="admin-profile-card-header">

                        <div>
                            <h2>
                                Password Management
                            </h2>

                            <p>
                                Set a new password for
                                this user account.
                            </p>
                        </div>

                    </div>

                    {!resettingPassword ? (
                        <div className="profile-action-section">

                            <div>
                                <h3>
                                    Reset Password
                                </h3>

                                <p>
                                    Create a new password
                                    for this user.
                                </p>
                            </div>

                            <button
                                type="button"
                                className="profile-action-btn"
                                onClick={() => {
                                    setError("");
                                    setSuccessMessage("");

                                    setPasswordData({
                                        newPassword: "",
                                        confirmPassword:
                                            "",
                                    });

                                    setResettingPassword(
                                        true
                                    );
                                }}
                            >
                                Reset Password
                            </button>

                        </div>
                    ) : (
                        <form
                            className="admin-profile-edit-form"
                            onSubmit={
                                handleResetPassword
                            }
                        >

                            <div className="profile-form-grid">

                                <div className="profile-form-group">

                                    <label htmlFor="newPassword">
                                        New Password
                                    </label>

                                    <div className="password-input-wrapper">
                                        <input
                                            id="newPassword"
                                            name="newPassword"
                                            type={showNewPassword ? "text" : "password"}
                                            value={
                                                passwordData.newPassword
                                            }
                                            onChange={
                                                handlePasswordChange
                                            }
                                            placeholder="Enter new password (min. 12 characters)"
                                            minLength={12}
                                            required
                                        />

                                        <button
                                            type="button"
                                            className="password-toggle"
                                            onClick={() =>
                                                setShowNewPassword(
                                                    (previous) => !previous
                                                )
                                            }
                                            aria-label={
                                                showNewPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                        >
                                            {showNewPassword ? "🙈" : "👁️"}
                                        </button>
                                    </div>

                                </div>

                                <div className="profile-form-group">

                                    <label htmlFor="confirmPassword">
                                        Confirm Password
                                    </label>

                                    <div className="password-input-wrapper">
                                        <input
                                            id="confirmPassword"
                                            name="confirmPassword"
                                            type={showConfirmPassword ? "text" : "password"}
                                            value={
                                                passwordData.confirmPassword
                                            }
                                            onChange={
                                                handlePasswordChange
                                            }
                                            placeholder="Confirm new password"
                                            minLength={12}
                                            required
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

                            </div>

                            <div className="profile-form-actions">

                                <button
                                    type="button"
                                    className="profile-cancel-btn"
                                    onClick={
                                        handleCancelPasswordReset
                                    }
                                    disabled={
                                        passwordSaving
                                    }
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="profile-save-btn"
                                    disabled={
                                        passwordSaving
                                    }
                                >
                                    {passwordSaving
                                        ? "Updating..."
                                        : "Update Password"}
                                </button>

                            </div>

                        </form>
                    )}

                </div>
            )}

            {/* ================================================= */}
            {/* QUIZ ACTIVITY */}
            {/* ONLY FOR NORMAL USERS */}
            {/* ================================================= */}

            {!isAdmin && (
                <div className="admin-profile-card">

                    <div className="admin-profile-card-header">

                        <div>
                            <h2>
                                Quiz Activity
                            </h2>

                            <p>
                                Summary of this user's
                                quiz activity.
                            </p>
                        </div>

                    </div>

                    <div className="admin-profile-info-grid">

                        <div className="profile-info-item">
                            <span>Total Tests</span>

                            <strong>
                                {quizActivity.totalTests}
                            </strong>
                        </div>

                        <div className="profile-info-item">
                            <span>Last Test</span>

                            <strong>
                                {quizActivity.lastTest ||
                                    "Never"}
                            </strong>
                        </div>

                        <div className="profile-info-item">
                            <span>Last Test Taken</span>

                            <strong>
                                {formatDate(
                                    quizActivity.lastTestTaken
                                )}
                            </strong>
                        </div>

                    </div>

                </div>
            )}

            {/* ================================================= */}
            {/* ACCOUNT MANAGEMENT */}
            {/* ONLY FOR NORMAL USERS */}
            {/* ================================================= */}

            {!isAdmin && (
                <div className="admin-profile-card">

                    <div className="admin-profile-card-header">

                        <div>
                            <h2>
                                Account Management
                            </h2>

                            <p>
                                Control this user's
                                account access and
                                status.
                            </p>
                        </div>

                    </div>

                    {/* ENABLE / DISABLE */}

                    <div className="profile-management-row">

                        <div>
                            <h3>
                                Account Status
                            </h3>

                            <p>
                                {user.status ===
                                "disabled"
                                    ? "This user cannot log in while the account is disabled."
                                    : "This user can currently log in and use QuizPro."}
                            </p>
                        </div>

                        <button
                            type="button"
                            className={
                                user.status ===
                                "disabled"
                                    ? "enable-user-btn"
                                    : "disable-user-btn"
                            }
                            onClick={
                                handleToggleStatus
                            }
                            disabled={
                                statusSaving ||
                                deletingUser
                            }
                        >
                            {statusSaving
                                ? "Updating..."
                                : user.status ===
                                  "disabled"
                                ? "Enable User"
                                : "Disable User"}
                        </button>

                    </div>

                    {/* DELETE USER */}

                    <div className="profile-management-row">

                        <div>
                            <h3>
                                Delete User
                            </h3>

                            <p>
                                Permanently delete
                                this user and their
                                quiz results. This
                                action cannot be
                                undone.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="delete-user-btn"
                            onClick={
                                handleDeleteUser
                            }
                            disabled={
                                deletingUser ||
                                statusSaving
                            }
                        >
                            {deletingUser
                                ? "Deleting..."
                                : "Delete User"}
                        </button>

                    </div>

                </div>
            )}

        </div>
    );
}

export default AdminUserProfile;