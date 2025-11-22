from datetime import datetime
import json
import sqlite3
from typing import Dict, List, Optional, Tuple
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

import db


class CourseOut(BaseModel):
    course_id: int
    title: str
    description: Optional[str]
    instructor: str
    hours: int
    rating: Optional[float]
    students: int
    cover_image: Optional[str] = None


class LessonOut(BaseModel):
    lesson_id: int
    title: str
    duration: int
    order_number: int
    content_url: Optional[str] = None
    assignment_id: Optional[int] = None
    assignment_title: Optional[str] = None
    assignment_due_at: Optional[str] = None


class CourseDetailOut(BaseModel):
    course: CourseOut
    lessons: List[LessonOut]


class EnrolledCourseOut(BaseModel):
    course_id: int
    course_title: str
    progress: int
    grade: Optional[str]
    certificate_issued: bool


class DashboardOut(BaseModel):
    user_name: str
    role: str
    courses: List[EnrolledCourseOut]



app = FastAPI(title="Philosopher Demo API")

# Move LoginRequest and /login endpoint here so 'app' is defined
class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    firstname: str
    lastname: str
    email: str
    password: str
    role: Optional[str] = "student"


class EnrollRequest(BaseModel):
    user_id: int
    course_id: int


class UserProfileOut(BaseModel):
    user_id: int
    full_name: str
    email: str
    role: str
    date_joined: Optional[str]
    profile_picture: Optional[str]
    status: Optional[str]


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str]
    profile_picture: Optional[str]
    status: Optional[str]


class EnrollmentDetailOut(BaseModel):
    course_id: int
    course_title: str
    progress: int
    completion_status: Optional[str]
    certificate_issued: bool
    enrollment_date: Optional[str]
    grade_letter: Optional[str]
    grade_score: Optional[float]


class ReviewOut(BaseModel):
    review_id: int
    rating: int
    comment: Optional[str]
    review_date: Optional[str]
    user_id: int
    course_id: int
    reviewer_name: Optional[str]


class ReviewCreate(BaseModel):
    rating: int
    comment: Optional[str]


class QuizQuestionOut(BaseModel):
    question_id: int
    question: str
    options: List[str]


class QuizOut(BaseModel):
    quiz_id: int
    title: Optional[str]
    description: Optional[str]
    questions: List[QuizQuestionOut]


class QuizSubmitIn(BaseModel):
    answers: List[int]
    quiz_id: Optional[int] = None
    user_id: Optional[int] = None


class QuizResultQuestion(BaseModel):
    question: str
    options: List[str]
    user_answer: Optional[int]
    correct_answer: int


class QuizResultOut(BaseModel):
    result_id: str
    score: int
    total: int
    questions: List[QuizResultQuestion]


quiz_results_store: Dict[str, Dict] = {}


class QuizScoreOut(BaseModel):
    attempted: bool
    score: Optional[int]
    total: Optional[int]


class AssignmentDetailOut(BaseModel):
    assignment_id: int
    course_id: int
    lesson_id: Optional[int]
    lesson_title: Optional[str]
    title: str
    due_at: Optional[str]
    prompt: str
    question_type: str
    options: List[str]
    multiple_select: bool
    max_score: Optional[int] = None


class AssignmentSubmissionIn(BaseModel):
    user_id: int
    selected_options: Optional[List[int]] = None
    response_text: Optional[str] = None


class AssignmentReviewOut(BaseModel):
    assignment_id: int
    course_id: int
    lesson_id: Optional[int]
    lesson_title: Optional[str]
    title: str
    prompt: str
    question_type: str
    options: List[str]
    multiple_select: bool
    selected_options: List[int]
    response_text: Optional[str]
    submitted_at: Optional[str]
    score: Optional[float]
    is_correct: Optional[bool]
    correct_options: List[int]
    solution: Optional[str]
    max_score: Optional[int] = None


class AssignmentStatusOut(BaseModel):
    assignment_id: int
    lesson_id: Optional[int]
    lesson_title: Optional[str]
    title: str
    due_at: Optional[str]
    submitted: bool
    score: Optional[float]
    max_score: Optional[int]
    submitted_at: Optional[str]


class LessonCompleteRequest(BaseModel):
    user_id: int


class LessonCompletionsOut(BaseModel):
    lesson_ids: List[int]


class CertificateOut(BaseModel):
    student_name: str
    student_email: str
    course_name: str
    completion_date: str
    instructor_name: Optional[str]
    instructor_signature: Optional[str]
    verification_code: str
    verification_url: str


def _fetch_user_profile(cur, user_id: int):
    cur.execute(
        '''
        SELECT User_ID, Full_Name, Email, Role, Date_Joined, Profile_Picture, Status
        FROM "User"
        WHERE User_ID = ?
        ''',
        (user_id,),
    )
    row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="User not found.")
    return row


def _profile_from_row(row) -> UserProfileOut:
    return UserProfileOut(
        user_id=row["User_ID"],
        full_name=row["Full_Name"],
        email=row["Email"],
        role=row["Role"],
        date_joined=row["Date_Joined"],
        profile_picture=row["Profile_Picture"],
        status=row["Status"],
    )

def _get_course_quiz(cur, course_id: int):
    cur.execute(
        '''
        SELECT Quiz_ID, Title, Description
        FROM Quiz
        WHERE Course_ID = ?
        ORDER BY Quiz_ID
        LIMIT 1
        ''',
        (course_id,),
    )
    quiz_row = cur.fetchone()
    if not quiz_row:
        raise HTTPException(status_code=404, detail="Quiz not found for this course.")
    cur.execute(
        '''
        SELECT
            Question_ID,
            Question_Text,
            IFNULL(Option_A, '') AS Option_A,
            IFNULL(Option_B, '') AS Option_B,
            IFNULL(Option_C, '') AS Option_C,
            IFNULL(Option_D, '') AS Option_D,
            Correct_Option
        FROM Question
        WHERE Quiz_ID = ?
        ORDER BY Question_ID
        ''',
        (quiz_row["Quiz_ID"],),
    )
    questions = cur.fetchall()
    if not questions:
        raise HTTPException(status_code=404, detail="No questions found for this quiz.")
    return quiz_row, questions


def _get_assignment_with_lesson(cur, assignment_id: int):
    # We reuse the Allow_multiple column to store the related Lesson_ID so every chapter can have an assignment.
    cur.execute(
        '''
        SELECT
            a.Assignment_ID,
            a.Title,
            a.Description,
            a.Due_At,
            a.Max_Score AS max_score,
            a.Allow_multiple AS lesson_id,
            a.Course_ID,
            l.Lesson_Title
        FROM Assignment a
        LEFT JOIN Lesson l ON l.Lesson_ID = a.Allow_multiple
        WHERE a.Assignment_ID = ?
        ''',
        (assignment_id,),
    )
    row = cur.fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    return row


def _parse_assignment_payload(row):
    description = row["Description"] or ""
    payload = {}
    if description.strip():
        try:
            payload = json.loads(description)
        except json.JSONDecodeError:
            payload = {"prompt": description}
    prompt = str(payload.get("prompt") or description or row["Title"])
    raw_options = payload.get("options") or []
    options = [str(option) for option in raw_options if option is not None]
    raw_correct = payload.get("correct_options") or []
    correct_options: List[int] = []
    for item in raw_correct:
        try:
            correct_options.append(int(item))
        except (TypeError, ValueError):
            continue
    multiple_select = payload.get("multiple_select")
    question_type = str(payload.get("type") or ("single_choice" if options else "text"))
    if multiple_select is None:
        multiple_select = question_type in {"multiple_choice", "multi_choice", "multiple_select"} or len(correct_options) > 1
    solution = payload.get("solution")
    return {
        "prompt": prompt,
        "options": options,
        "correct_options": sorted(correct_options),
        "question_type": question_type,
        "multiple_select": bool(multiple_select),
        "solution": solution.strip() if isinstance(solution, str) else None,
    }


def _build_assignment_detail(row, payload) -> AssignmentDetailOut:
    return AssignmentDetailOut(
        assignment_id=row["Assignment_ID"],
        course_id=row["Course_ID"],
        lesson_id=row["lesson_id"],
        lesson_title=row["Lesson_Title"],
        title=row["Title"],
        due_at=row["Due_At"],
        prompt=payload["prompt"],
        question_type=payload["question_type"],
        options=payload["options"],
        multiple_select=payload["multiple_select"],
        max_score=row["max_score"],
    )


def _decode_submission_content(content_ref: Optional[str]):
    if not content_ref:
        return [], None
    try:
        parsed = json.loads(content_ref)
    except json.JSONDecodeError:
        return [], content_ref
    selected = parsed.get("selected_options") or []
    response_text = parsed.get("response_text")
    clean_selected: List[int] = []
    for value in selected:
        try:
            clean_selected.append(int(value))
        except (TypeError, ValueError):
            continue
    return sorted(clean_selected), response_text


def _build_assignment_review(row, payload, submission_row) -> AssignmentReviewOut:
    selected_options, response_text = _decode_submission_content(submission_row["Content_Ref"])
    correct_options = payload["correct_options"]
    is_correct = None
    score = submission_row["Score"]
    if payload["options"] and correct_options:
        is_correct = sorted(selected_options) == correct_options
        if score is None:
            score = row["max_score"] if is_correct else 0
    return AssignmentReviewOut(
        assignment_id=row["Assignment_ID"],
        course_id=row["Course_ID"],
        lesson_id=row["lesson_id"],
        lesson_title=row["Lesson_Title"],
        title=row["Title"],
        prompt=payload["prompt"],
        question_type=payload["question_type"],
        options=payload["options"],
        multiple_select=payload["multiple_select"],
        selected_options=selected_options,
        response_text=response_text,
        submitted_at=submission_row["Submitted_At"],
        score=score,
        is_correct=is_correct,
        correct_options=correct_options,
        solution=payload["solution"],
        max_score=row["max_score"],
    )


def _list_assignment_statuses(cur, user_id: int, course_id: int) -> List[AssignmentStatusOut]:
    cur.execute(
        '''
        SELECT
            a.Assignment_ID,
            a.Title,
            a.Due_At,
            a.Max_Score,
            l.Lesson_ID,
            l.Lesson_Title,
            l.Order_Number,
            s.Submitted_At,
            s.Score
        FROM Assignment a
        LEFT JOIN Lesson l ON l.Lesson_ID = a.Allow_multiple
        LEFT JOIN Submission s
            ON s.Assignment_ID = a.Assignment_ID
            AND s.Student_ID = ?
        WHERE a.Course_ID = ?
        ORDER BY IFNULL(l.Order_Number, a.Assignment_ID)
        ''',
        (user_id, course_id),
    )
    rows = cur.fetchall()
    return [
        AssignmentStatusOut(
            assignment_id=row["Assignment_ID"],
            lesson_id=row["Lesson_ID"],
            lesson_title=row["Lesson_Title"],
            title=row["Title"],
            due_at=row["Due_At"],
            submitted=bool(row["Submitted_At"]),
            score=row["Score"],
            max_score=row["Max_Score"],
            submitted_at=row["Submitted_At"],
        )
        for row in rows
    ]


def _ensure_user_exists(cur, user_id: int):
    cur.execute('SELECT 1 FROM "User" WHERE User_ID = ?', (user_id,))
    if not cur.fetchone():
        raise HTTPException(status_code=404, detail="User not found.")


def _get_enrollment(cur, user_id: int, course_id: int):
    cur.execute(
        '''
        SELECT Enrollment_ID, Progress
        FROM Enrollment
        WHERE User_ID = ? AND Course_ID = ?
        ''',
        (user_id, course_id),
    )
    return cur.fetchone()


def _get_enrollment_record(cur, user_id: int, course_id: int):
    cur.execute(
        '''
        SELECT Enrollment_ID, Progress, Completion_Status, Course_ID, User_ID
        FROM Enrollment
        WHERE User_ID = ? AND Course_ID = ?
        ''',
        (user_id, course_id),
    )
    return cur.fetchone()


def _count_lessons(cur, course_id: int) -> int:
    cur.execute('SELECT COUNT(*) AS count FROM Lesson WHERE Course_ID = ?', (course_id,))
    return cur.fetchone()["count"] or 0


def _count_assignments(cur, course_id: int) -> int:
    cur.execute('SELECT COUNT(*) AS count FROM Assignment WHERE Course_ID = ?', (course_id,))
    return cur.fetchone()["count"] or 0


def _count_completed_lessons(cur, user_id: int, course_id: int) -> int:
    cur.execute(
        '''
        SELECT COUNT(*) AS count
        FROM LessonProgress
        WHERE User_ID = ? AND Course_ID = ?
        ''',
        (user_id, course_id),
    )
    return cur.fetchone()["count"] or 0


def _count_completed_assignments(cur, user_id: int, course_id: int) -> int:
    cur.execute(
        '''
        SELECT COUNT(DISTINCT s.Assignment_ID) AS count
        FROM Submission s
        JOIN Assignment a ON a.Assignment_ID = s.Assignment_ID
        WHERE s.Student_ID = ? AND a.Course_ID = ?
        ''',
        (user_id, course_id),
    )
    return cur.fetchone()["count"] or 0


def _get_quiz_ratio(cur, enrollment_id: int) -> float:
    cur.execute(
        '''
        SELECT Score, Total
        FROM QuizAttempt
        WHERE Enrollment_ID = ?
        ORDER BY Attempt_ID DESC
        LIMIT 1
        ''',
        (enrollment_id,),
    )
    row = cur.fetchone()
    if not row or not row["Total"]:
        return 0.0
    total = max(row["Total"], 1)
    score = max(0, min(row["Score"], total))
    return score / total


def _score_to_letter(score: float) -> str:
    if score >= 97:
        return "A+"
    if score >= 93:
        return "A"
    if score >= 90:
        return "A-"
    if score >= 87:
        return "B+"
    if score >= 83:
        return "B"
    if score >= 80:
        return "B-"
    if score >= 77:
        return "C+"
    if score >= 73:
        return "C"
    if score >= 70:
        return "C-"
    if score >= 60:
        return "D"
    return "F"


def _update_grade(cur, enrollment_id: int, score: float):
    letter = _score_to_letter(score)
    completed_at = datetime.utcnow().isoformat() if score >= 100 else None
    cur.execute('SELECT Grade_ID FROM Grade WHERE Enrollment_ID = ?', (enrollment_id,))
    row = cur.fetchone()
    if row:
        cur.execute(
            '''
            UPDATE Grade
            SET Final_Score = ?, Letter = ?, Completed_At = ?
            WHERE Grade_ID = ?
            ''',
            (score, letter, completed_at, row["Grade_ID"]),
        )
    else:
        cur.execute(
            '''
            INSERT INTO Grade (Final_Score, Letter, Completed_At, Enrollment_ID)
            VALUES (?, ?, ?, ?)
            ''',
            (score, letter, completed_at, enrollment_id),
        )


def _recompute_learning_progress(cur, user_id: int, course_id: int):
    enrollment = _get_enrollment_record(cur, user_id, course_id)
    if not enrollment:
        return

    total_lessons = _count_lessons(cur, course_id)
    total_assignments = _count_assignments(cur, course_id)
    total_content = max(total_lessons + total_assignments, 1)
    completed_lessons = _count_completed_lessons(cur, user_id, course_id)
    completed_assignments = _count_completed_assignments(cur, user_id, course_id)

    content_completed = min(completed_lessons + completed_assignments, total_content)
    content_ratio = content_completed / total_content
    content_percent = content_ratio * 70

    quiz_ratio = _get_quiz_ratio(cur, enrollment["Enrollment_ID"])
    quiz_percent = quiz_ratio * 30

    final_percent = round(min(content_percent + quiz_percent, 100), 2)
    progress_value = int(round(min(content_percent + quiz_percent, 100)))
    completion_status = "completed" if progress_value >= 100 else "in_progress"

    certificate_flag = 1 if progress_value >= 100 else 0
    cur.execute(
        '''
        UPDATE Enrollment
        SET Progress = ?, Completion_Status = ?, Certificate_Issued = ?
        WHERE Enrollment_ID = ?
        ''',
        (progress_value, completion_status, certificate_flag, enrollment["Enrollment_ID"]),
    )
    _update_grade(cur, enrollment["Enrollment_ID"], final_percent)

@app.post("/login")
def login(data: LoginRequest):
    conn = db.get_connection()
    cur = conn.cursor()
    cur.execute('SELECT User_ID, Full_Name, Email, Password, Role FROM "User" WHERE Email = ?', (data.email,))
    user = cur.fetchone()
    conn.close()
    if not user or user["Password"] != data.password:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return {"user_id": user["User_ID"], "full_name": user["Full_Name"], "role": user["Role"]}


@app.post("/register")
def register(data: RegisterRequest):
    firstname = data.firstname.strip()
    lastname = data.lastname.strip()
    if not firstname or not lastname:
        raise HTTPException(status_code=400, detail="Firstname and lastname are required.")

    email = data.email.strip().lower()
    full_name = f"{firstname} {lastname}".strip()
    role = (data.role or "student").lower()

    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute('SELECT 1 FROM "User" WHERE Email = ?', (email,))
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Email is already registered.")

        cur.execute(
            '''
            INSERT INTO "User" (Full_Name, Email, Password, Role, Date_Joined, Status)
            VALUES (?, ?, ?, ?, ?, ?)
            ''',
            (
                full_name,
                email,
                data.password,
                role,
                datetime.utcnow().isoformat(),
                "active",
            ),
        )
        conn.commit()
        user_id = cur.lastrowid
    except sqlite3.IntegrityError as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail="Unable to complete registration.") from exc
    finally:
        conn.close()

    return JSONResponse(
        status_code=201,
        content={
            "user_id": user_id,
            "full_name": full_name,
            "email": email,
            "role": role,
        },
    )


@app.get("/users/{user_id}/profile", response_model=UserProfileOut)
def get_profile(user_id: int):
    conn = db.get_connection()
    try:
        cur = conn.cursor()
        row = _fetch_user_profile(cur, user_id)
        return _profile_from_row(row)
    finally:
        conn.close()


@app.put("/users/{user_id}/profile", response_model=UserProfileOut)
def update_profile(user_id: int, data: ProfileUpdateRequest):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        _fetch_user_profile(cur, user_id)  # ensures user exists

        fields = []
        values = []

        if data.full_name is not None:
            full_name = data.full_name.strip()
            if not full_name:
                raise HTTPException(status_code=400, detail="Full name cannot be empty.")
            fields.append('Full_Name = ?')
            values.append(full_name)
        if data.profile_picture is not None:
            picture = data.profile_picture.strip() or None
            fields.append('Profile_Picture = ?')
            values.append(picture)
        if data.status is not None:
            fields.append('Status = ?')
            values.append(data.status.strip())

        if fields:
            values.append(user_id)
            cur.execute(f'UPDATE "User" SET {", ".join(fields)} WHERE User_ID = ?', values)
            conn.commit()

        row = _fetch_user_profile(cur, user_id)
        return _profile_from_row(row)
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to update profile.") from exc
    finally:
        conn.close()


@app.get(
    "/users/{user_id}/courses/{course_id}",
    response_model=EnrollmentDetailOut,
)
def get_user_course(user_id: int, course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            '''
            SELECT
                c.Course_ID AS course_id,
                c.Course_Title AS course_title,
                e.Progress AS progress,
                e.Completion_Status AS completion_status,
                e.Enrollment_Date AS enrollment_date,
                CASE WHEN e.Certificate_Issued = 1 THEN 1 ELSE 0 END AS certificate_issued,
                g.Letter AS grade_letter,
                g.Final_Score AS grade_score
            FROM Enrollment e
            JOIN Course c ON c.Course_ID = e.Course_ID
            LEFT JOIN Grade g ON g.Enrollment_ID = e.Enrollment_ID
            WHERE e.User_ID = ? AND e.Course_ID = ?
            ''',
            (user_id, course_id),
        )
        row = cur.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Enrollment not found.")
        return EnrollmentDetailOut(
            course_id=row["course_id"],
            course_title=row["course_title"],
            progress=row["progress"],
            completion_status=row["completion_status"],
            certificate_issued=bool(row["certificate_issued"]),
            enrollment_date=row["enrollment_date"],
            grade_letter=row["grade_letter"],
            grade_score=row["grade_score"],
        )
    finally:
        conn.close()


@app.get("/courses/{course_id}/reviews", response_model=List[ReviewOut])
def list_reviews(course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    cur.execute(
        '''
        SELECT
            r.Review_ID AS review_id,
            r.Rating AS rating,
            r.Comment AS comment,
            r.Review_Date AS review_date,
            r.User_ID AS user_id,
            r.Course_ID AS course_id,
            u.Full_Name AS reviewer_name
        FROM Review r
        LEFT JOIN "User" u ON u.User_ID = r.User_ID
        WHERE r.Course_ID = ?
        ORDER BY r.Review_ID DESC
        ''',
        (course_id,),
    )
    rows = cur.fetchall()
    conn.close()
    return [
        ReviewOut(
            review_id=row["review_id"],
            rating=row["rating"],
            comment=row["comment"],
            review_date=row["review_date"],
            user_id=row["user_id"],
            course_id=row["course_id"],
            reviewer_name=row["reviewer_name"],
        )
        for row in rows
    ]


@app.post("/courses/{course_id}/reviews", response_model=ReviewOut, status_code=201)
def create_review(course_id: int, data: ReviewCreate, user_id: int):
    if data.rating < 1 or data.rating > 5:
        raise HTTPException(status_code=400, detail="Rating must be between 1 and 5.")

    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute('SELECT 1 FROM Course WHERE Course_ID = ?', (course_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Course not found.")

        cur.execute('SELECT 1 FROM "User" WHERE User_ID = ?', (user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="User not found.")

        cur.execute(
            '''
            SELECT Review_ID FROM Review
            WHERE Course_ID = ? AND User_ID = ?
            ''',
            (course_id, user_id),
        )
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="You already reviewed this course.")

        cur.execute(
            '''
            INSERT INTO Review (Rating, Comment, Review_Date, User_ID, Course_ID)
            VALUES (?, ?, ?, ?, ?)
            ''',
            (
                data.rating,
                (data.comment or "").strip(),
                datetime.utcnow().isoformat(),
                user_id,
                course_id,
            ),
        )
        conn.commit()
        review_id = cur.lastrowid

        cur.execute(
            '''
            SELECT r.Review_ID AS review_id,
                   r.Rating AS rating,
                   r.Comment AS comment,
                   r.Review_Date AS review_date,
                   r.User_ID AS user_id,
                   r.Course_ID AS course_id,
                   u.Full_Name AS reviewer_name
            FROM Review r
            LEFT JOIN "User" u ON u.User_ID = r.User_ID
            WHERE r.Review_ID = ?
            ''',
            (review_id,),
        )
        row = cur.fetchone()
        return ReviewOut(
            review_id=row["review_id"],
            rating=row["rating"],
            comment=row["comment"],
            review_date=row["review_date"],
            user_id=row["user_id"],
            course_id=row["course_id"],
            reviewer_name=row["reviewer_name"],
        )
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to submit review.") from exc
    finally:
        conn.close()


@app.get(
    "/courses/{course_id}/reviews/user/{user_id}",
    response_model=ReviewOut,
)
def get_user_review(course_id: int, user_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    cur.execute(
        '''
        SELECT
            r.Review_ID AS review_id,
            r.Rating AS rating,
            r.Comment AS comment,
            r.Review_Date AS review_date,
            r.User_ID AS user_id,
            r.Course_ID AS course_id,
            u.Full_Name AS reviewer_name
        FROM Review r
        LEFT JOIN "User" u ON u.User_ID = r.User_ID
        WHERE r.Course_ID = ? AND r.User_ID = ?
        ''',
        (course_id, user_id),
    )
    row = cur.fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Review not found.")
    return ReviewOut(
        review_id=row["review_id"],
        rating=row["rating"],
        comment=row["comment"],
        review_date=row["review_date"],
        user_id=row["user_id"],
        course_id=row["course_id"],
        reviewer_name=row["reviewer_name"],
    )


@app.get("/courses/{course_id}/quiz", response_model=QuizOut)
def get_quiz(course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        quiz_row, question_rows = _get_course_quiz(cur, course_id)
        questions = [
            QuizQuestionOut(
                question_id=row["Question_ID"],
                question=row["Question_Text"],
                options=[row["Option_A"], row["Option_B"], row["Option_C"], row["Option_D"]],
            )
            for row in question_rows
        ]
        return QuizOut(
            quiz_id=quiz_row["Quiz_ID"],
            title=quiz_row["Title"],
            description=quiz_row["Description"],
            questions=questions,
        )
    finally:
        conn.close()


@app.get("/assignments/{assignment_id}", response_model=AssignmentDetailOut)
def get_assignment(assignment_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        row = _get_assignment_with_lesson(cur, assignment_id)
        payload = _parse_assignment_payload(row)
        return _build_assignment_detail(row, payload)
    finally:
        conn.close()


@app.post("/assignments/{assignment_id}/submit", response_model=AssignmentReviewOut)
def submit_assignment(assignment_id: int, data: AssignmentSubmissionIn):
    if data.user_id is None:
        raise HTTPException(status_code=400, detail="User id is required.")
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        _ensure_user_exists(cur, data.user_id)
        row = _get_assignment_with_lesson(cur, assignment_id)
        enrollment = _get_enrollment(cur, data.user_id, row["Course_ID"])
        if not enrollment:
            raise HTTPException(
                status_code=403,
                detail="Enroll in this course to submit the assignment.",
            )
        payload = _parse_assignment_payload(row)
        selected = list(data.selected_options or [])
        response_text = (data.response_text or "").strip() or None

        if payload["options"]:
            if not selected:
                raise HTTPException(status_code=400, detail="Please select an answer before submitting.")
            normalized: List[int] = []
            for option_index in selected:
                try:
                    idx = int(option_index)
                except (TypeError, ValueError):
                    raise HTTPException(status_code=400, detail="Invalid option index.") from None
                if idx < 0 or idx >= len(payload["options"]):
                    raise HTTPException(status_code=400, detail="Selected option is out of range.")
                normalized.append(idx)
            if not payload["multiple_select"] and len(normalized) != 1:
                raise HTTPException(status_code=400, detail="Select exactly one answer for this question.")
            if payload["multiple_select"]:
                selected = sorted(set(normalized))
            else:
                selected = [normalized[0]]
        else:
            if not response_text:
                raise HTTPException(status_code=400, detail="Response text is required.")
            selected = []

        timestamp = datetime.utcnow().isoformat()
        correct_options = payload["correct_options"]
        is_correct = None
        score = None
        if payload["options"] and correct_options:
            is_correct = sorted(selected) == sorted(correct_options)
            score = row["max_score"] if is_correct else 0

        feedback_value = "submitted"
        if is_correct is True:
            feedback_value = "correct"
        elif is_correct is False:
            feedback_value = "incorrect"

        content_ref = json.dumps(
            {
                "selected_options": selected,
                "response_text": response_text,
            }
        )

        cur.execute(
            '''
            SELECT Submission_ID
            FROM Submission
            WHERE Assignment_ID = ? AND Student_ID = ?
            ''',
            (assignment_id, data.user_id),
        )
        existing = cur.fetchone()
        if existing:
            cur.execute(
                '''
                UPDATE Submission
                SET Submitted_At = ?, Content_Ref = ?, Score = ?, Feedback = ?
                WHERE Submission_ID = ?
                ''',
                (timestamp, content_ref, score, feedback_value, existing["Submission_ID"]),
            )
        else:
            cur.execute(
                '''
                INSERT INTO Submission (Submitted_At, Content_Ref, Score, Feedback, Student_ID, Assignment_ID)
                VALUES (?, ?, ?, ?, ?, ?)
                ''',
                (timestamp, content_ref, score, feedback_value, data.user_id, assignment_id),
            )
        _recompute_learning_progress(cur, data.user_id, row["Course_ID"])

        submission_row = {
            "Submitted_At": timestamp,
            "Content_Ref": content_ref,
            "Score": score,
        }
        conn.commit()
        return _build_assignment_review(row, payload, submission_row)
    except HTTPException:
        conn.rollback()
        raise
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to submit assignment.") from exc
    finally:
        conn.close()


@app.post("/lessons/{lesson_id}/complete")
def complete_lesson(lesson_id: int, data: LessonCompleteRequest):
    if data.user_id is None:
        raise HTTPException(status_code=400, detail="User id is required.")
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        _ensure_user_exists(cur, data.user_id)
        cur.execute(
            '''
            SELECT Lesson_ID, Course_ID
            FROM Lesson
            WHERE Lesson_ID = ?
            ''',
            (lesson_id,),
        )
        lesson = cur.fetchone()
        if not lesson:
            raise HTTPException(status_code=404, detail="Lesson not found.")
        enrollment = _get_enrollment(cur, data.user_id, lesson["Course_ID"])
        if not enrollment:
            raise HTTPException(status_code=403, detail="Enroll in this course to track progress.")
        cur.execute(
            '''
            SELECT 1 FROM LessonProgress
            WHERE User_ID = ? AND Lesson_ID = ?
            ''',
            (data.user_id, lesson_id),
        )
        if not cur.fetchone():
            cur.execute(
                '''
                INSERT INTO LessonProgress (User_ID, Course_ID, Lesson_ID, Completed_At)
                VALUES (?, ?, ?, ?)
                ''',
                (data.user_id, lesson["Course_ID"], lesson_id, datetime.utcnow().isoformat()),
            )
        _recompute_learning_progress(cur, data.user_id, lesson["Course_ID"])
        conn.commit()
        return {"message": "Lesson marked as completed."}
    except HTTPException:
        conn.rollback()
        raise
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to update lesson progress.") from exc
    finally:
        conn.close()


@app.get(
    "/assignments/{assignment_id}/submission/{user_id}",
    response_model=AssignmentReviewOut,
)
def get_assignment_submission(assignment_id: int, user_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        row = _get_assignment_with_lesson(cur, assignment_id)
        cur.execute(
            '''
            SELECT Submitted_At, Content_Ref, Score
            FROM Submission
            WHERE Assignment_ID = ? AND Student_ID = ?
            ''',
            (assignment_id, user_id),
        )
        submission = cur.fetchone()
        if not submission:
            raise HTTPException(status_code=404, detail="Submission not found.")
        payload = _parse_assignment_payload(row)
        return _build_assignment_review(row, payload, submission)
    finally:
        conn.close()


@app.get(
    "/users/{user_id}/courses/{course_id}/assignments",
    response_model=List[AssignmentStatusOut],
)
def list_assignment_statuses(user_id: int, course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        _ensure_user_exists(cur, user_id)
        cur.execute('SELECT 1 FROM Course WHERE Course_ID = ?', (course_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Course not found.")
        return _list_assignment_statuses(cur, user_id, course_id)
    finally:
        conn.close()


@app.get(
    "/users/{user_id}/courses/{course_id}/lessons/completions",
    response_model=LessonCompletionsOut,
)
def list_lesson_completions(user_id: int, course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        _ensure_user_exists(cur, user_id)
        cur.execute('SELECT 1 FROM Course WHERE Course_ID = ?', (course_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Course not found.")
        cur.execute(
            '''
            SELECT Lesson_ID
            FROM LessonProgress
            WHERE User_ID = ? AND Course_ID = ?
            ORDER BY Lesson_ID
            ''',
            (user_id, course_id),
        )
        rows = cur.fetchall()
        return LessonCompletionsOut(lesson_ids=[row["Lesson_ID"] for row in rows])
    finally:
        conn.close()


@app.get(
    "/users/{user_id}/courses/{course_id}/certificate",
    response_model=CertificateOut,
)
def get_course_certificate(user_id: int, course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute('SELECT Full_Name, Email FROM "User" WHERE User_ID = ?', (user_id,))
        user_row = cur.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found.")

        cur.execute(
            '''
            SELECT
                c.Course_Title,
                IFNULL(i.Full_Name, 'Instructor') AS instructor_name
            FROM Course c
            LEFT JOIN "User" i ON c.Instructor_ID = i.User_ID
            WHERE c.Course_ID = ?
            ''',
            (course_id,),
        )
        course_row = cur.fetchone()
        if not course_row:
            raise HTTPException(status_code=404, detail="Course not found.")

        cur.execute(
            '''
            SELECT g.Completed_At, g.Final_Score
            FROM Grade g
            JOIN Enrollment e ON g.Enrollment_ID = e.Enrollment_ID
            WHERE e.User_ID = ? AND e.Course_ID = ?
            ''',
            (user_id, course_id),
        )
        grade_row = cur.fetchone()
        if not grade_row or not grade_row["Completed_At"]:
            raise HTTPException(status_code=400, detail="Certificate not available yet.")

        completion_date = grade_row["Completed_At"]
        verification_code = f"CERT-{user_id}-{course_id}"
        verification_url = f"https://philosopher.example.com/certificates/{verification_code}"
        signature_url = "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=60"

        return CertificateOut(
            student_name=user_row["Full_Name"],
            student_email=user_row["Email"],
            course_name=course_row["Course_Title"],
            completion_date=completion_date,
            instructor_name=course_row["instructor_name"],
            instructor_signature=signature_url,
            verification_code=verification_code,
            verification_url=verification_url,
        )
    finally:
        conn.close()


@app.post("/courses/{course_id}/quiz/submit", response_model=QuizResultOut)
def submit_quiz(course_id: int, payload: QuizSubmitIn):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        if not payload.user_id:
            raise HTTPException(status_code=400, detail="User ID is required to submit a quiz.")
        cur.execute(
            '''
            SELECT Enrollment_ID FROM Enrollment
            WHERE User_ID = ? AND Course_ID = ?
            ''',
            (payload.user_id, course_id),
        )
        enrollment_row = cur.fetchone()
        if not enrollment_row:
            raise HTTPException(status_code=400, detail="User is not enrolled in this course.")
        enrollment_id = enrollment_row["Enrollment_ID"]

        quiz_row, question_rows = _get_course_quiz(cur, course_id)
        total_questions = len(question_rows)
        if total_questions == 0:
            raise HTTPException(status_code=400, detail="Quiz has no questions.")
        if payload.answers is None or len(payload.answers) != total_questions:
            raise HTTPException(status_code=400, detail="Answers do not match question count.")

        results = []
        score = 0
        option_order = ["A", "B", "C", "D"]
        for idx, row in enumerate(question_rows):
            options = [row["Option_A"], row["Option_B"], row["Option_C"], row["Option_D"]]
            correct_letter = (row["Correct_Option"] or "").strip().upper()
            if correct_letter not in option_order:
                raise HTTPException(status_code=500, detail="Invalid correct option in database.")
            correct_idx = option_order.index(correct_letter)
            user_answer = payload.answers[idx]
            if user_answer == correct_idx:
                score += 1
            results.append(
                QuizResultQuestion(
                    question=row["Question_Text"],
                    options=options,
                    user_answer=user_answer,
                    correct_answer=correct_idx,
                )
            )

        submitted_at = datetime.utcnow().isoformat()
        cur.execute(
            '''
            INSERT INTO QuizAttempt (Enrollment_ID, Quiz_ID, Score, Total, Submitted_At)
            VALUES (?, ?, ?, ?, ?)
            ''',
            (enrollment_id, quiz_row["Quiz_ID"], score, total_questions, submitted_at),
        )
        _recompute_learning_progress(cur, payload.user_id, course_id)
        conn.commit()

        result_id = str(uuid4())
        quiz_results_store[result_id] = {
            "course_id": course_id,
            "score": score,
            "total": total_questions,
            "questions": [r.dict() for r in results],
        }
        return QuizResultOut(
            result_id=result_id,
            score=score,
            total=total_questions,
            questions=results,
        )
    finally:
        conn.close()


@app.get("/courses/{course_id}/quiz/result/{result_id}", response_model=QuizResultOut)
def get_quiz_result(course_id: int, result_id: str):
    result = quiz_results_store.get(result_id)
    if not result or result["course_id"] != course_id:
        raise HTTPException(status_code=404, detail="Result not found.")
    return QuizResultOut(
        result_id=result_id,
        score=result["score"],
        total=result["total"],
        questions=[QuizResultQuestion(**q) for q in result["questions"]],
    )


@app.get(
    "/users/{user_id}/courses/{course_id}/quiz-score",
    response_model=QuizScoreOut,
)
def get_quiz_score(user_id: int, course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute(
            '''
            SELECT Enrollment_ID FROM Enrollment
            WHERE User_ID = ? AND Course_ID = ?
            ''',
            (user_id, course_id),
        )
        enrollment = cur.fetchone()
        if not enrollment:
            raise HTTPException(status_code=404, detail="Enrollment not found.")
        cur.execute(
            '''
            SELECT Score, Total
            FROM QuizAttempt
            WHERE Enrollment_ID = ?
            ORDER BY Attempt_ID DESC
            LIMIT 1
            ''',
            (enrollment["Enrollment_ID"],),
        )
        attempt = cur.fetchone()
        if not attempt:
            return QuizScoreOut(attempted=False, score=None, total=None)
        return QuizScoreOut(
            attempted=True,
            score=attempt["Score"],
            total=attempt["Total"],
        )
    finally:
        conn.close()


@app.post("/enroll")
def enroll(data: EnrollRequest):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute('SELECT 1 FROM "User" WHERE User_ID = ?', (data.user_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="User not found.")

        cur.execute('SELECT 1 FROM Course WHERE Course_ID = ?', (data.course_id,))
        if not cur.fetchone():
            raise HTTPException(status_code=404, detail="Course not found.")

        cur.execute(
            '''
            SELECT 1 FROM Enrollment
            WHERE User_ID = ? AND Course_ID = ?
            ''',
            (data.user_id, data.course_id),
        )
        if cur.fetchone():
            raise HTTPException(status_code=400, detail="Already enrolled in this course.")

        cur.execute(
            '''
            INSERT INTO Enrollment (
                Enrollment_Date,
                Progress,
                Completion_Status,
                Certificate_Issued,
                User_ID,
                Course_ID
            )
            VALUES (?, ?, ?, ?, ?, ?)
            ''',
            (
                datetime.utcnow().isoformat(),
                0,
                "not_started",
                0,
                data.user_id,
                data.course_id,
            ),
        )
        conn.commit()
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to enroll.") from exc
    finally:
        conn.close()

    return {"message": "Enrolled successfully."}


@app.delete("/users/{user_id}", status_code=204)
def delete_user(user_id: int):
    conn = db.get_connection()
    cur = conn.cursor()
    try:
        cur.execute('SELECT Role FROM "User" WHERE User_ID = ?', (user_id,))
        user_row = cur.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found.")

        cur.execute('DELETE FROM LessonProgress WHERE User_ID = ?', (user_id,))
        cur.execute('DELETE FROM Submission WHERE Student_ID = ?', (user_id,))
        cur.execute('DELETE FROM Review WHERE User_ID = ?', (user_id,))

        cur.execute('SELECT Enrollment_ID FROM Enrollment WHERE User_ID = ?', (user_id,))
        enrollment_rows = cur.fetchall()
        for row in enrollment_rows:
            enrollment_id = row["Enrollment_ID"]
            cur.execute('DELETE FROM QuizAttempt WHERE Enrollment_ID = ?', (enrollment_id,))
            cur.execute('DELETE FROM Grade WHERE Enrollment_ID = ?', (enrollment_id,))
            cur.execute('DELETE FROM Certificate WHERE Enrollment_ID = ?', (enrollment_id,))

        cur.execute('DELETE FROM Enrollment WHERE User_ID = ?', (user_id,))
        cur.execute('UPDATE Course SET Instructor_ID = NULL WHERE Instructor_ID = ?', (user_id,))
        cur.execute('DELETE FROM "User" WHERE User_ID = ?', (user_id,))
        conn.commit()
    except HTTPException:
        conn.rollback()
        raise
    except sqlite3.Error as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail="Unable to delete account.") from exc
    finally:
        conn.close()
    return Response(status_code=204)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup_event():
    db.init_db()
    db.ensure_support_tables()


@app.get("/courses", response_model=List[CourseOut])
def list_courses():
    conn = db.get_connection()
    cur = conn.cursor()
    cur.execute(
        '''
        SELECT
            c.Course_ID AS course_id,
            c.Course_Title AS title,
            c.Description AS description,
            IFNULL(u.Full_Name, 'Unknown') AS instructor,
            IFNULL(c.Hours, 0) AS hours,
            c.Rating_Average AS rating,
            COUNT(e.Enrollment_ID) AS students,
            c.Cover_Image_URL AS cover_image
        FROM Course c
        LEFT JOIN "User" u ON c.Instructor_ID = u.User_ID
        LEFT JOIN Enrollment e ON e.Course_ID = c.Course_ID
        GROUP BY c.Course_ID
        ORDER BY c.Course_ID
        '''
    )
    rows = cur.fetchall()
    conn.close()
    return [CourseOut(**row) for row in rows]


@app.get("/courses/{course_id}", response_model=CourseDetailOut)
def get_course_detail(course_id: int):
    conn = db.get_connection()
    cur = conn.cursor()

    cur.execute(
        '''
        SELECT
            c.Course_ID AS course_id,
            c.Course_Title AS title,
            c.Description AS description,
            IFNULL(u.Full_Name, 'Unknown') AS instructor,
            IFNULL(c.Hours, 0) AS hours,
            c.Rating_Average AS rating,
            c.Cover_Image_URL AS cover_image,
            (
                SELECT COUNT(*)
                FROM Enrollment e
                WHERE e.Course_ID = c.Course_ID
            ) AS students
        FROM Course c
        LEFT JOIN "User" u ON c.Instructor_ID = u.User_ID
        WHERE c.Course_ID = ?
        ''',
        (course_id,),
    )
    row = cur.fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Course not found")

    cur.execute(
        '''
        SELECT
            l.Lesson_ID AS lesson_id,
            l.Lesson_Title AS title,
            IFNULL(l.Duration, 0) AS duration,
            IFNULL(l.Order_Number, 0) AS order_number,
            l.Content_URL AS content_url,
            a.Assignment_ID AS assignment_id,
            a.Title AS assignment_title,
            a.Due_At AS assignment_due_at
        FROM Lesson l
        LEFT JOIN Assignment a
            ON a.Course_ID = l.Course_ID
            AND a.Allow_multiple = l.Lesson_ID
        WHERE l.Course_ID = ?
        ORDER BY l.Order_Number
        ''',
        (course_id,),
    )
    lessons_rows = cur.fetchall()
    conn.close()

    course = CourseOut(**row)
    lessons = [LessonOut(**lr) for lr in lessons_rows]
    return CourseDetailOut(course=course, lessons=lessons)


@app.get("/users/{user_id}/dashboard", response_model=DashboardOut)
def get_dashboard(user_id: int):
    conn = db.get_connection()
    cur = conn.cursor()

    cur.execute(
        'SELECT Full_Name, Role FROM "User" WHERE User_ID = ?',
        (user_id,),
    )
    user_row = cur.fetchone()
    if not user_row:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found")

    cur.execute(
        '''
        SELECT
            c.Course_ID AS course_id,
            c.Course_Title AS course_title,
            e.Progress AS progress,
            g.Letter AS grade,
            CASE WHEN e.Certificate_Issued = 1 THEN 1 ELSE 0 END AS certificate_issued
        FROM Enrollment e
        JOIN Course c ON e.Course_ID = c.Course_ID
        LEFT JOIN Grade g ON g.Enrollment_ID = e.Enrollment_ID
        WHERE e.User_ID = ?
        ORDER BY c.Course_ID
        ''',
        (user_id,),
    )
    course_rows = cur.fetchall()
    conn.close()

    courses = [
        EnrolledCourseOut(
            course_id=r["course_id"],
            course_title=r["course_title"],
            progress=r["progress"],
            grade=r["grade"],
            certificate_issued=bool(r["certificate_issued"]),
        )
        for r in course_rows
    ]

    return DashboardOut(
        user_name=user_row["Full_Name"],
        role=user_row["Role"],
        courses=courses,
    )
