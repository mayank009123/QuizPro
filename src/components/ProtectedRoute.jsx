import { Navigate } from "react-router-dom";

function ProtectedRoute({ children }) {
  const token =
    sessionStorage.getItem("quizProToken");

  const user =
    sessionStorage.getItem("quizProUser");

  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  return children;
}

export default ProtectedRoute;