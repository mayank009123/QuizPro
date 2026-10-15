import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import teamMemberOne from "../assets/member1.jpeg";
import teamMemberTwo from "../assets/member2.jpeg";
import teamMemberThree from "../assets/member3.jpeg";

const groupPhoto = null; // Example: import teamGroupPhoto from "../assets/team-group.jpg"; then set groupPhoto = teamGroupPhoto.

const teamMembers = [
  {
    id: 1,
    name: "Sapna Tiwari",
    role: " Group Leader, Frontend Developer",
    caption: "Frontend and user interfaceReact UI and responsive design",
    photo:teamMemberOne,
    photoClass: "sapna-photo",
    fallback: "TM",
    details: "I worked on the QuizPro user interface, responsive layouts, navigation, and the user experience. My goal was to make online quizzes easy to use",
  },
  {
    id: 2,
    name: "Mayank Singh",
    role: "Backend Developer",
    caption: "APIs and application logic",
    photoClass: "mayank-photo",
    photo:teamMemberTwo,
    fallback: "TM",
    details: "I worked on the Node.js and Express backend, API integration, authentication, and the logic used by QuizPro",
  },
  {
    id: 3,
    name: "Yash Kumar Jha",
    role: "Database and Testing",
    caption: " MySQL, Testing, content, and documentation",
    photo:teamMemberThree,
    photoClass: "yash-photo",
    fallback: "TM",
    details: "I worked on MySQL database integration, testing application features, checking quiz results, and documenting the project",
  },
];

function AboutUs() {
  const [selectedMember, setSelectedMember] = useState(null);
  const storedUser = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("quizProUser") || "null");
    } catch {
      return null;
    }
  })();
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
  member.photo ? (
    <img
      className={`${className} ${member.photoClass || ""}`}
      src={member.photo}
      alt={member.name}
    />
  ) : (
    <div
      className={`${className} about-photo-placeholder`}
      aria-label={`${member.name} photo placeholder`}
    >
      <span>{member.fallback}</span>
    </div>
  )
);

  return (
    <main className={`about-page${isAdminView ? " about-page-admin" : ""}`}>
      <section className="about-hero">
        <span className="about-eyebrow">THE PEOPLE BEHIND QUIZPRO</span>
        <h1>Meet the <span>team</span></h1>
        <p>A small team, one shared goal: making learning more engaging, one quiz at a time.</p>
        <div className="about-group-photo" aria-label="QuizPro team group photo">
          {groupPhoto ? (
            <img src={groupPhoto} alt="The three QuizPro team members together" />
          ) : (
            <div className="about-group-placeholder">
              <div className="about-group-avatars">
                {teamMembers.map((member) => (
                  <div className="about-group-avatar" key={member.id}>{member.fallback}</div>
                ))}
              </div>
              <strong>Your team photo goes here</strong>
              <span>Replace this placeholder with a group photo of all three members.</span>
            </div>
          )}
        </div>
      </section>

      <section className="about-team-section">
        <div className="about-section-heading">
          <span>OUR CONTRIBUTIONS</span>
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
              <h3>{member.name}</h3>
              <p>{member.caption}</p>
              <span className="about-member-link">View contribution <span aria-hidden="true">→</span></span>
            </button>
          ))}
        </div>
      </section>

      <div className="about-back-link"><Link to="/">← Back to QuizPro</Link></div>

      {selectedMember && (
        <div className="about-modal-backdrop" onClick={() => setSelectedMember(null)} role="presentation">
          <section
            className="about-member-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button className="about-modal-close" type="button" onClick={() => setSelectedMember(null)} aria-label="Close details">×</button>
            {renderPhoto(selectedMember, "about-modal-photo")}
            <span className="about-member-role">{selectedMember.role}</span>
            <h2 id="about-modal-title">{selectedMember.name}</h2>
            <p className="about-modal-caption">{selectedMember.caption}</p>
            <div className="about-modal-divider" />
            <p className="about-modal-details">{selectedMember.details}</p>
          </section>
        </div>
      )}
    </main>
  );
}

export default AboutUs;
