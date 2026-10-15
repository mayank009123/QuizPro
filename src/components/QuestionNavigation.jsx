function QuestionNavigation({
  total,
  current,
  answers,
  onSelect,
}) {
  return (
    <div className="question-navigation">
      <h3>Questions</h3>

      <div className="question-numbers">
        {Array.from({ length: total }, (_, index) => {
          const answered = answers[index] !== undefined;
          const active = index === current;

          return (
            <button
              key={index}
              className={`
                question-number
                ${active ? "active" : ""}
                ${answered ? "answered" : ""}
              `}
              onClick={() => onSelect(index)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default QuestionNavigation;