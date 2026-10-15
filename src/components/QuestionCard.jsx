function QuestionCard({
  question,
  selectedAnswer,
  onAnswer,
}) {
  return (
    <div className="question-card">
      <div className="question-header">
        <span className="difficulty">
          {question.difficulty}
        </span>
      </div>

      <h2>{question.question}</h2>

      <div className="options">
        {question.options.map((option, index) => (
          <button
            key={option}
            className={`option ${
              selectedAnswer === option ? "selected" : ""
            }`}
            onClick={() => onAnswer(option)}
          >
            <span className="option-letter">
              {String.fromCharCode(65 + index)}
            </span>

            <span>{option}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default QuestionCard;