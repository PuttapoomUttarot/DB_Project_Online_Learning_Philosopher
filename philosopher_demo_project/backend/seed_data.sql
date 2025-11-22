INSERT INTO "User" (Full_Name, Email, Password, Role, Date_Joined, Status)
VALUES
('Sandee Nakub', 'sandee@example.com', 'password', 'student', '2025-01-01', 'active'),
('AAA BBB', 'aaa@example.com', 'password', 'student', '2025-03-15', 'active'),
('CCC DDD', 'ccc@example.com', 'password', 'student', '2025-03-20', 'active'),
('Prof. Alpha', 'alpha@example.com', 'password', 'instructor', '2024-10-01', 'active');

INSERT INTO Course (Course_Title, Description, Category, Level, Language, Price, Created_Date, Rating_Average, Instructor_ID, Hours, Cover_Image_URL)
VALUES
('Programming 1', 'Basic programming concepts with hands-on exercises.', 'Programming', 'Beginner', 'English', 0, '2025-01-10', 4.8, 4, 40, 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80'),
('Math 2', 'Intermediate mathematics with calculus and algebra.', 'Mathematics', 'Intermediate', 'English', 0, '2025-02-01', 4.5, 4, 80, 'https://images.unsplash.com/photo-1509228468518-180dd4864904?auto=format&fit=crop&w=1200&q=80'),
('Chinese 1', 'Beginner Chinese language and culture.', 'Language', 'Beginner', 'Chinese', 0, '2025-02-15', 4.9, 4, 120, 'assets/images/chinese-language-day1-scaled.jpg');

INSERT INTO Enrollment (Enrollment_Date, Progress, Completion_Status, Certificate_Issued, User_ID, Course_ID)
VALUES
('2025-03-01', 70, 'in_progress', 0, 1, 1),
('2025-03-01', 10, 'in_progress', 0, 2, 1),
('2025-03-05', 0, 'not_started', 0, 1, 2),
('2025-03-10', 100, 'completed', 1, 1, 3);

INSERT INTO Grade (Final_Score, Letter, Completed_At, Enrollment_ID)
VALUES
(85, 'B+', '2025-04-01', 1),
(92, 'A', '2025-04-10', 4);

INSERT INTO Certificate (Issue_Date, Certificate_URL, Enrollment_ID)
VALUES
('2025-04-10', 'https://example.com/certificates/1', 4);

INSERT INTO Lesson (Lesson_Title, Content_Type, Content_URL, Duration, Order_Number, Course_ID)
VALUES
('Chapter 1: Intro', 'video', 'https://youtu.be/vHH-xALwGP4?si=9wpORUV507NM_o0O', 68, 1, 1),
('Chapter 2: Variables', 'video', 'https://youtu.be/jbyGs2oOOkE?si=gP78jtXLHO6WV1Wu', 65, 2, 1),
('Chapter 3: Conditions', 'video', 'https://youtu.be/T6-2IjyhkIA?si=69CB4xBK2G7wXCqT', 59, 3, 1),
('Limits and Continuity', 'video', 'https://example.com/videos/m2c1', 60, 1, 2),
('Basic Greetings', 'video', 'https://youtu.be/JMStfbZDt1k?si=JSWkS_oRXd3DZcT8', 32, 1, 3);

INSERT INTO Quiz (Title, Description, Due_At, Max_Score, Allow_multiple, Attempts_allowed, Course_ID)
VALUES
('Quiz 1', 'Basic programming quiz.', '2025-03-20', 10, 0, 1, 1);

INSERT INTO Question (Question_Text, Option_A, Option_B, Option_C, Option_D, Correct_Option, Quiz_ID)
VALUES
('What should I eat today at 6:00 PM?', 'banana', 'pad-thai', 'papaya salad', 'All of them', 'D', 1);

INSERT INTO Assignment (Title, Description, Due_At, Max_Score, Allow_multiple, Course_ID)
VALUES
('Chapter 1 Reflection', '{"prompt": "Which thinker is closely associated with the claim that ''the unexamined life is not worth living''?", "type": "single_choice", "options": ["Aristotle", "Socrates", "Immanuel Kant", "Confucius"], "correct_options": [1], "solution": "Socrates delivered this idea in Plato''s Apology to remind us that reflection drives ethical living."}', '2025-04-10T23:59:00Z', 10, 1, 1),
('Chapter 2 Thought Experiment', '{"prompt": "Select the principles that best describe utilitarian thinking.", "type": "multi_choice", "options": ["Morality is defined by duty regardless of outcomes.", "Actions are right when they promote overall happiness.", "The greatest good for the greatest number is the aim.", "Only intentions - not consequences - matter."], "correct_options": [1, 2], "solution": "Utilitarianism evaluates acts by their outcomes, especially aggregated happiness for many people."}', '2025-04-15T23:59:00Z', 10, 2, 1),
('Chapter 3 Scenario', '{"prompt": "What does Kant believe should guide our moral decisions?", "type": "single_choice", "options": ["Pleasure and pain", "The categorical imperative", "Tradition and culture", "Personal happiness"], "correct_options": [1], "solution": "For Kant, the categorical imperative - acting only on maxims that could be universal laws - is the anchor."}', '2025-04-20T23:59:00Z', 10, 3, 1),
('Homework 1', 'Differentiate the given expression and upload your solution.', '2025-03-25', 10, 4, 2),
('Chapter 1 Greeting Check', '{"prompt": "Which phrase correctly expresses ''hello'' in Mandarin Pinyin as taught in Chapter 1?", "type": "single_choice", "options": ["Ni hao", "Xiexie", "Zaijian", "Wan''an"], "correct_options": [0], "solution": "''Ni hao'' is the standard Mandarin greeting covered in Chinese 1 Chapter 1."}', '2025-05-05T23:59:00Z', 10, 5, 3);

INSERT INTO Announcement (Title, Body, Posted_At, Posted_By, Course_ID)
VALUES
('Welcome to Programming 1', 'Please read the course overview before starting.', '2025-03-01', 4, 1);


-- Quiz 2 for Programming 1 (Course_ID = 1)
INSERT INTO Quiz (Title, Description, Due_At, Max_Score, Allow_multiple, Attempts_allowed, Course_ID)
VALUES
('Quiz 2', 'Programming 1: Basic Python and Logic', '2025-04-01', 10, 0, 1, 1);

-- Add 2 questions for Quiz 2 (assume Quiz_ID = 2)
INSERT INTO Question (Question_Text, Option_A, Option_B, Option_C, Option_D, Correct_Option, Quiz_ID)
VALUES
('What is the output of print(2 + 3 * 4)?', '14', '20', '24', '9', 'A', 2),
('Which of the following is a valid variable name in Python?', '2variable', 'variable_2', 'variable-2', 'variable 2', 'B', 2);

-- Quiz 1 for Chinese 1 (Course_ID = 3)
INSERT INTO Quiz (Title, Description, Due_At, Max_Score, Allow_multiple, Attempts_allowed, Course_ID)
VALUES
('Chinese 1 Quiz 1', 'Foundational Mandarin greetings and tones.', '2025-05-01', 10, 0, 1, 3);

-- Add 1 question for the Chinese 1 quiz (assume Quiz_ID = 3 when seeding from scratch)
INSERT INTO Question (Question_Text, Option_A, Option_B, Option_C, Option_D, Correct_Option, Quiz_ID)
VALUES
('Which Mandarin phrase means ''hello'' in Chinese 1?', 'Ni hao', 'Xiexie', 'Zaijian', 'Qing', 'A', 3);
