DROP TABLE IF EXISTS Question;
DROP TABLE IF EXISTS Quiz;
DROP TABLE IF EXISTS Submission;
DROP TABLE IF EXISTS Assignment;
DROP TABLE IF EXISTS Announcement;
DROP TABLE IF EXISTS Lesson;
DROP TABLE IF EXISTS Certificate;
DROP TABLE IF EXISTS Grade;
DROP TABLE IF EXISTS Review;
DROP TABLE IF EXISTS Enrollment;
DROP TABLE IF EXISTS Course;
DROP TABLE IF EXISTS "User";

CREATE TABLE "User" (
    User_ID        INTEGER PRIMARY KEY AUTOINCREMENT,
    Full_Name      TEXT NOT NULL,
    Email          TEXT NOT NULL UNIQUE,
    Password       TEXT NOT NULL,
    Role           TEXT NOT NULL, -- 'student' or 'instructor'
    Date_Joined    TEXT,
    Profile_Picture TEXT,
    Status         TEXT
);

CREATE TABLE Course (
    Course_ID      INTEGER PRIMARY KEY AUTOINCREMENT,
    Course_Title   TEXT NOT NULL,
    Description    TEXT,
    Category       TEXT,
    Level          TEXT,
    Language       TEXT,
    Price          REAL,
    Created_Date   TEXT,
    Rating_Average REAL,
    Instructor_ID  INTEGER,
    Hours          INTEGER,
    Cover_Image_URL TEXT,
    FOREIGN KEY (Instructor_ID) REFERENCES "User"(User_ID)
);

CREATE TABLE Enrollment (
    Enrollment_ID     INTEGER PRIMARY KEY AUTOINCREMENT,
    Enrollment_Date   TEXT,
    Progress          INTEGER,
    Completion_Status TEXT,
    Certificate_Issued INTEGER DEFAULT 0,
    User_ID           INTEGER NOT NULL,
    Course_ID         INTEGER NOT NULL,
    FOREIGN KEY (User_ID) REFERENCES "User"(User_ID),
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE Grade (
    Grade_ID     INTEGER PRIMARY KEY AUTOINCREMENT,
    Final_Score  REAL,
    Letter       TEXT,
    Completed_At TEXT,
    Enrollment_ID INTEGER NOT NULL,
    FOREIGN KEY (Enrollment_ID) REFERENCES Enrollment(Enrollment_ID)
);

CREATE TABLE Certificate (
    Certificate_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Issue_Date     TEXT,
    Certificate_URL TEXT,
    Enrollment_ID  INTEGER NOT NULL,
    FOREIGN KEY (Enrollment_ID) REFERENCES Enrollment(Enrollment_ID)
);

CREATE TABLE Lesson (
    Lesson_ID    INTEGER PRIMARY KEY AUTOINCREMENT,
    Lesson_Title TEXT NOT NULL,
    Content_Type TEXT,
    Content_URL  TEXT,
    Duration     INTEGER,
    Order_Number INTEGER,
    Course_ID    INTEGER NOT NULL,
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE LessonProgress (
    Progress_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    User_ID INTEGER NOT NULL,
    Course_ID INTEGER NOT NULL,
    Lesson_ID INTEGER NOT NULL,
    Completed_At TEXT,
    UNIQUE(User_ID, Lesson_ID),
    FOREIGN KEY (User_ID) REFERENCES "User"(User_ID),
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID),
    FOREIGN KEY (Lesson_ID) REFERENCES Lesson(Lesson_ID)
);

CREATE TABLE Quiz (
    Quiz_ID      INTEGER PRIMARY KEY AUTOINCREMENT,
    Title        TEXT,
    Description  TEXT,
    Due_At       TEXT,
    Max_Score    INTEGER,
    Allow_multiple INTEGER,
    Attempts_allowed INTEGER,
    Course_ID    INTEGER NOT NULL,
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE Question (
    Question_ID   INTEGER PRIMARY KEY AUTOINCREMENT,
    Question_Text TEXT NOT NULL,
    Option_A      TEXT,
    Option_B      TEXT,
    Option_C      TEXT,
    Option_D      TEXT,
    Correct_Option TEXT,
    Quiz_ID       INTEGER NOT NULL,
    FOREIGN KEY (Quiz_ID) REFERENCES Quiz(Quiz_ID)
);

CREATE TABLE QuizAttempt (
    Attempt_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Enrollment_ID INTEGER NOT NULL,
    Quiz_ID INTEGER NOT NULL,
    Score INTEGER,
    Total INTEGER,
    Submitted_At TEXT,
    FOREIGN KEY (Enrollment_ID) REFERENCES Enrollment(Enrollment_ID),
    FOREIGN KEY (Quiz_ID) REFERENCES Quiz(Quiz_ID)
);

CREATE TABLE Assignment (
    Assignment_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Title         TEXT,
    Description   TEXT,
    Due_At        TEXT,
    Max_Score     INTEGER,
    Allow_multiple INTEGER,
    Course_ID     INTEGER NOT NULL,
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE Submission (
    Submission_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Submitted_At  TEXT,
    Content_Ref   TEXT,
    Score         REAL,
    Feedback      TEXT,
    Student_ID    INTEGER NOT NULL,
    Assignment_ID INTEGER NOT NULL,
    FOREIGN KEY (Student_ID) REFERENCES "User"(User_ID),
    FOREIGN KEY (Assignment_ID) REFERENCES Assignment(Assignment_ID)
);

CREATE TABLE Announcement (
    Announcement_ID INTEGER PRIMARY KEY AUTOINCREMENT,
    Title           TEXT,
    Body            TEXT,
    Posted_At       TEXT,
    Posted_By       INTEGER,
    Course_ID       INTEGER NOT NULL,
    FOREIGN KEY (Posted_By) REFERENCES "User"(User_ID),
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);

CREATE TABLE Review (
    Review_ID   INTEGER PRIMARY KEY AUTOINCREMENT,
    Rating      INTEGER,
    Comment     TEXT,
    Review_Date TEXT,
    User_ID     INTEGER NOT NULL,
    Course_ID   INTEGER NOT NULL,
    FOREIGN KEY (User_ID) REFERENCES "User"(User_ID),
    FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID)
);
