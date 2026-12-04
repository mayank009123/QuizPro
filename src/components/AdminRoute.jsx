import { Navigate } from "react-router-dom";

function AdminRoute({ children }) {
  const savedUser = sessionStorage.getItem("quizProUser");

  if (!savedUser) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(savedUser);

    if (user.role !== "admin") {
      return <Navigate to="/dashboard" replace />;
    }

    return children;
  } catch {
    sessionStorage.removeItem("quizProUser");

    return <Navigate to="/login" replace />;
  }
}

export default AdminRoute;
