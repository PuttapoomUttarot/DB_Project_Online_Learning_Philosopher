from pathlib import Path
import sqlite3

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "philosopher.db"
SCHEMA_PATH = BASE_DIR / "schema.sql"
SEED_PATH = BASE_DIR / "seed_data.sql"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    if DB_PATH.exists():
        return
    conn = get_connection()
    with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    with open(SEED_PATH, "r", encoding="utf-8") as f:
        conn.executescript(f.read())
    conn.commit()
    conn.close()


def ensure_support_tables():
    """Create newer helper tables if they do not exist."""
    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS LessonProgress (
            Progress_ID INTEGER PRIMARY KEY AUTOINCREMENT,
            User_ID INTEGER NOT NULL,
            Course_ID INTEGER NOT NULL,
            Lesson_ID INTEGER NOT NULL,
            Completed_At TEXT,
            UNIQUE(User_ID, Lesson_ID),
            FOREIGN KEY (User_ID) REFERENCES "User"(User_ID),
            FOREIGN KEY (Course_ID) REFERENCES Course(Course_ID),
            FOREIGN KEY (Lesson_ID) REFERENCES Lesson(Lesson_ID)
        )
        """
    )
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS QuizAttempt (
            Attempt_ID INTEGER PRIMARY KEY AUTOINCREMENT,
            Enrollment_ID INTEGER NOT NULL,
            Quiz_ID INTEGER NOT NULL,
            Score INTEGER,
            Total INTEGER,
            Submitted_At TEXT,
            FOREIGN KEY (Enrollment_ID) REFERENCES Enrollment(Enrollment_ID),
            FOREIGN KEY (Quiz_ID) REFERENCES Quiz(Quiz_ID)
        )
        """
    )
    conn.commit()
    conn.close()
