import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import teamMemberOne from "../assets/member1.jpeg";
import teamMemberTwo from "../assets/member2.jpeg";
import teamMemberThree from "../assets/member3.jpeg";

const teamMembers = [
  {
    id: 1,
    name: "Sapna Tiwari",
    role: "Group Leader · Frontend Developer",
    caption: "React UI and responsive design",
    photo: teamMemberOne,
    photoClass: "sapna-photo",
    details:
      "I worked on the QuizPro user interface, responsive layouts, navigation, and the overall user experience. My focus was to make the application clear and easy to use, while keeping its pages consistent across different screen sizes.",
  },
  {
    id: 2,
    name: "Mayank Singh",
    role: "Backend Developer",
    caption: "APIs and application logic",
    photo: teamMemberTwo,
    photoClass: "mayank-photo",
    details:
      "I worked on the Node.js and Express backend, API integration, authentication, and the application logic used by QuizPro. My work helped connect the frontend with the server-side features of the application.",
  },
  {
    id: 3,
    name: "Yash Kumar Jha",
    role: "Database and Testing",
    caption: "MySQL, testing, content, and documentation",
    photo: teamMemberThree,
    photoClass: "yash-photo",
    details:
      "I worked on MySQL database integration, testing application features, checking quiz results, and documenting the project. I also helped identify issues and verify that the main features worked as expected.",
  },
];

function AboutUs() {
  const [selectedMember, setSelectedMember] = useState(null);

  let storedUser = null;
  try {
    storedUser = JSON.parse(sessionStorage.getItem("quizProUser") || "null");
  } catch {
    storedUser = null;
  }

  const isAdminView = storedUser?.role === "admin";

  useEffect(() => {
    if (!selectedMember) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setSelectedMember(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedMember]);

  const renderPhoto = (member, className = "") => (
    <img
      className={`${className} ${member.photoClass}`}
      src={member.photo}
      alt={member.name}
    />
  );

  return (
    <main className={`about-page${isAdminView ? " about-page-admin" : ""}`}>
      <section className="about-team-section" aria-labelledby="about-team-title">
        <div className="about-section-heading">
          <span>OUR TEAM</span>
          <h1 id="about-team-title">Meet the people behind QuizPro</h1>
          <p>Get to know the team and the work each member contributed.</p>
        </div>

        <div className="about-team-grid">
          {teamMembers.map((member) => (
            <button
              type="button"
              className="about-member-card"
              key={member.id}
              onClick={() => setSelectedMember(member)}
              aria-label={`View details for ${member.name}`}
            >
              <div className="about-member-photo-wrap">
                {renderPhoto(member, "about-member-photo")}
                <span className="about-photo-open" aria-hidden="true">↗</span>
              </div>
              <span className="about-member-role">{member.role}</span>
              <h2>{member.name}</h2>
              <p>{member.caption}</p>
              <span className="about-member-link">
                View contribution <span aria-hidden="true">→</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <div className="about-back-link">
        <Link to="/">← Back to QuizPro</Link>
      </div>

      {selectedMember && (
        <div
          className="about-modal-backdrop"
          onClick={() => setSelectedMember(null)}
          role="presentation"
        >
          <section
            className="about-member-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="about-modal-close"
              type="button"
              onClick={() => setSelectedMember(null)}
              aria-label="Close member details"
            >
              ×
            </button>

            <div className="about-modal-profile">
              <div className="about-modal-image-column">
                {renderPhoto(selectedMember, "about-modal-photo")}
                <span className="about-member-role">{selectedMember.role}</span>
              </div>

              <div className="about-modal-info">
                <span className="about-modal-label">TEAM MEMBER PROFILE</span>
                <h2 id="about-modal-title">{selectedMember.name}</h2>
                <p className="about-modal-caption">{selectedMember.caption}</p>
                <div className="about-modal-divider" />
                <h3>Contribution to QuizPro</h3>
                <p className="about-modal-details">{selectedMember.details}</p>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default AboutUs;
