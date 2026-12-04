import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";

// Load page code only when a route needs it.
const Home = lazy(() => import("./pages/Home"));
const CategoryQuiz = lazy(() => import("./pages/CategoryQuiz"));
const QuizSelection = lazy(() => import("./pages/QuizSelection"));
const Instructions = lazy(() => import("./pages/Instructions"));
const Quiz = lazy(() => import("./pages/Quiz"));
const Result = lazy(() => import("./pages/Result"));
const History = lazy(() => import("./pages/History"));
const HistoryDetails = lazy(() => import("./pages/HistoryDetails"));
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminResults = lazy(() => import("./pages/AdminResults"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminUserProfile = lazy(() => import("./pages/AdminUserProfile"));
const AdminQuestions = lazy(() => import("./pages/AdminQuestions"));
const AboutUs = lazy(() => import("./pages/AboutUs"));

function AboutUsRoute() {
  const location = useLocation();

  if (location.state?.fromAboutLink !== true) {
    return <Navigate to="/" replace />;
  }

  return <AboutUs />;
}

function App() {
  return (
    <>
      <Navbar />

      <Suspense
        fallback={
          <div className="page-loading" role="status" aria-live="polite">
            Loading QuizPro...
          </div>
        }
      >
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Home />} />
          <Route path="/about-us" element={<AboutUsRoute />} />

          <Route
            path="/login"
            element={
              <>
                <Home />
                <Login />
              </>
            }
          />

          <Route
            path="/register"
            element={
              <>
                <Home />
                <Register />
              </>
            }
          />

          {/* User routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/quizzes"
            element={
              <ProtectedRoute>
                <QuizSelection />
              </ProtectedRoute>
            }
          />

          <Route
            path="/category/:category"
            element={
              <ProtectedRoute>
                <CategoryQuiz />
              </ProtectedRoute>
            }
          />

          <Route
            path="/instructions/:category/:quiz"
            element={
              <ProtectedRoute>
                <Instructions />
              </ProtectedRoute>
            }
          />

          <Route
            path="/quiz/:category/:quiz"
            element={
              <ProtectedRoute>
                <Quiz />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          <Route
            path="/result"
            element={
              <ProtectedRoute>
                <Result />
              </ProtectedRoute>
            }
          />

          <Route
            path="/history"
            element={
              <ProtectedRoute>
                <History />
              </ProtectedRoute>
            }
          />

          <Route
            path="/history/:id"
            element={
              <ProtectedRoute>
                <HistoryDetails />
              </ProtectedRoute>
            }
          />

          {/* Admin routes */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/results"
            element={
              <AdminRoute>
                <AdminResults />
              </AdminRoute>
            }
          />

          {/* Admin-only result details route.
              HistoryDetails switches to the admin details API when admin=true. */}
          <Route
            path="/admin/history/:id"
            element={
              <AdminRoute>
                <HistoryDetails />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/users"
            element={
              <AdminRoute>
                <AdminUsers />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/users/:id"
            element={
              <AdminRoute>
                <AdminUserProfile />
              </AdminRoute>
            }
          />

          <Route
            path="/admin/questions"
            element={
              <AdminRoute>
                <AdminQuestions />
              </AdminRoute>
            }
          />
        </Routes>
      </Suspense>

      <Footer />
    </>
  );
}

export default App;