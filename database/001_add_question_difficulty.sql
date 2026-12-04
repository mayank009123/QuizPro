-- QuizPro adaptive quiz: add difficulty metadata without changing existing questions.
-- Existing rows are assigned medium automatically. Back up quizpro before running.
USE quizpro;
ALTER TABLE quiz_questions
  ADD COLUMN difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium' AFTER correct_answer;
