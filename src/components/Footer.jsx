import { Link, useLocation } from "react-router-dom";

function Footer() {
  const location = useLocation();
  const isQuizPage = location.pathname.startsWith("/quiz/");

  let isAdmin = false;
  try {
    isAdmin = JSON.parse(sessionStorage.getItem("quizProUser") || "null")?.role === "admin";
  } catch {
    isAdmin = false;
  }

  const handleNavigation = (event) => {
    if (!isQuizPage) return;
    event.preventDefault();
    alert("Please complete the quiz before leaving this page.");
  };

  return (
    <footer className={`site-footer${isAdmin ? " site-footer-admin" : ""}`}>

      <div className="site-footer-inner">
        <Link
          to="/"
          className="site-footer-brand"
          aria-label="QuizPro home"
          onClick={handleNavigation}
        >
          Quiz<span>Pro</span>
        </Link>
        <small>© {new Date().getFullYear()} QuizPro. All rights reserved.</small>
      </div>

      {/* Easter egg: an invisible hotspot, disabled while taking a quiz */}
      {!isQuizPage && (
        <Link
          to="/about-us"
          state={{ fromAboutLink: true }}
          className="footer-easter-egg"
          aria-label="Discover the QuizPro team"
          title=""
        />
      )}
    </footer>
  );
}

export default Footer;
