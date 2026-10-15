import { Navigate } from "react-router-dom";

function AdminRoute({ children }) {
  const token = sessionStorage.getItem("quizProToken");
  const savedUser = sessionStorage.getItem("quizProUser");

  if (!token || !savedUser) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(savedUser);

    if (user.role !== "admin") {
      return <Navigate to="/dashboard" replace />;
    }

    return children;
  } catch (error) {
    sessionStorage.removeItem("quizProToken");
    sessionStorage.removeItem("quizProUser");

    return <Navigate to="/login" replace />;
  }
}

export default AdminRoute;