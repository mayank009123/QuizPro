-- =========================================================
-- QuizPro Database Schema for MySQL
-- Compatible with MySQL 8.0+ / MariaDB 10.4+
-- =========================================================

CREATE DATABASE IF NOT EXISTS `quizpro`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `quizpro`;

-- ---------------------------------------------------------
-- 1. USERS TABLE
-- Stores student and administrator accounts.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` VARCHAR(50) NOT NULL UNIQUE,
  `name` VARCHAR(100) NOT NULL,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  `status` ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `last_login` TIMESTAMP NULL DEFAULT NULL,
  INDEX `idx_users_role` (`role`),
  INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 2. QUIZ CATEGORIES
-- High-level subject areas (e.g. "Computer Science", "Mathematics")
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `quiz_categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL UNIQUE,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 3. QUIZ TOPICS (QUIZZES)
-- Specific quizzes under a category (e.g. "React Basics", "Python 101")
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `quiz_topics` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_category_topic` (`category_id`, `name`),
  CONSTRAINT `fk_topics_category`
    FOREIGN KEY (`category_id`)
    REFERENCES `quiz_categories` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 4. QUIZ QUESTIONS
-- Four-option multiple choice questions with server-stored answer keys.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `quiz_questions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `topic_id` INT NOT NULL,
  `question_text` TEXT NOT NULL,
  `option_a` VARCHAR(1000) NOT NULL,
  `option_b` VARCHAR(1000) NOT NULL,
  `option_c` VARCHAR(1000) NOT NULL,
  `option_d` VARCHAR(1000) NOT NULL,
  `correct_answer` VARCHAR(1000) NOT NULL,
  `difficulty` ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  `source` VARCHAR(20) NOT NULL DEFAULT 'manual',
  `status` VARCHAR(20) NOT NULL DEFAULT 'approved',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_questions_topic` (`topic_id`),
  CONSTRAINT `fk_questions_topic`
    FOREIGN KEY (`topic_id`)
    REFERENCES `quiz_topics` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------
-- 5. QUIZ RESULTS
-- Completed quiz attempts, verified scores, and answer breakdowns.
-- ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS `quiz_results` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `category` VARCHAR(255) NOT NULL,
  `score` INT NOT NULL DEFAULT 0,
  `total_questions` INT NOT NULL DEFAULT 0,
  `percentage` INT NOT NULL DEFAULT 0,
  `quiz_details` LONGTEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_results_user` (`user_id`),
  INDEX `idx_results_created` (`created_at`),
  CONSTRAINT `fk_results_user`
    FOREIGN KEY (`user_id`)
    REFERENCES `users` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


