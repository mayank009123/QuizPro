
import { Navigate } from "react-router-dom";

function ProtectedRoute({ children }) {
  const savedUser = sessionStorage.getItem("quizProUser");

  if (!savedUser) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(savedUser);

    // Administrators must use the admin dashboard.
    if (user.role === "admin") {
      return <Navigate to="/admin" replace />;
    }

    return children;
  } catch {
    sessionStorage.removeItem("quizProUser");
    sessionStorage.removeItem("quizProToken");

    return <Navigate to="/login" replace />;
  }
}

export default ProtectedRoute;
