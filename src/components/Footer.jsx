import { Link } from "react-router-dom";

function Footer() {
  let isAdmin = false;
  try {
    isAdmin = JSON.parse(sessionStorage.getItem("quizProUser") || "null")?.role === "admin";
  } catch {
    isAdmin = false;
  }

  return (
    <footer className={`site-footer${isAdmin ? " site-footer-admin" : ""}`}>

      <div className="site-footer-inner">
        <Link to="/" className="site-footer-brand" aria-label="QuizPro home">
          Quiz<span>Pro</span>
        </Link>
        <small>© {new Date().getFullYear()} QuizPro. All rights reserved.</small>
      </div>

      {/* Easter egg: an invisible, keyboard-accessible hotspot at the footer's bottom-right. */}
      <Link
        to="/about-us"
        state={{ fromAboutLink: true }}
        className="footer-easter-egg"
        aria-label="Discover the QuizPro team"
        title=""
      />
    </footer>
  );
}

export default Footer;
