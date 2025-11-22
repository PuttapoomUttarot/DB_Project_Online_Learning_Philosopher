# Philosopher Demo Platform

Philosopher is a small-scale online learning prototype built for a database systems course. It combines a FastAPI backend with a static HTML/CSS/JS frontend to demonstrate core LMS features such as course browsing, enrollment, lesson progress, and quiz submissions.

---

## Table of Contents
1. [Tech Stack](#tech-stack)
2. [Project Structure](#project-structure)
3. [Getting Started](#getting-started)
4. [Backend Overview](#backend-overview)
5. [Frontend Overview](#frontend-overview)
6. [Sample Data & Accounts](#sample-data--accounts)
7. [Next Steps](#next-steps)

---

## Tech Stack
| Layer     | Technology                                  |
|-----------|----------------------------------------------|
| Backend   | FastAPI, SQLite (via `sqlite3`), Pydantic    |
| Frontend  | Static HTML, Tailwind CSS (CDN), vanilla JS  |
| Tooling   | Python 3.12+, `uvicorn`, `pip`/`venv`        |

---

## Project Structure
```
philosopher_demo_project/
├── backend/
│   ├── main.py            # FastAPI app, routes, business logic
│   ├── db.py              # SQLite connection helpers
│   ├── schema.sql         # Full schema for rebuilds
│   ├── seed_data.sql      # Initial data for development/demo
│   └── philosopher.db     # SQLite file used during development
├── frontend/
│   ├── index.html         # Landing page / marketing hero
│   ├── explore.html       # Course exploration grid
│   ├── course-detail.html # Details + lessons + quizzes
│   ├── course-player.html # Lesson player + progress tracking
│   ├── profile.html       # User profile + grades
│   ├── assets/            # Local images referenced by the UI
│   └── js/                # Page-specific scripts
├── requirements.txt       # Python dependencies
├── README.md              # This document
└── venv/                  # Optional virtual environment (gitignored)
```

---

## Getting Started
> Python 3.12+ is recommended. All commands assume the repo root (`philosopher_demo_project/`) as the working directory.

1. **Create & activate a virtual environment (optional but recommended)**
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```

2. **Install backend dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Run the FastAPI server**
   ```bash
   C:/project/web3/.venv/Scripts/python.exe -m uvicorn main:app --reload
   # or, from repo root:
   python -m uvicorn backend.main:app --reload
   ```
   - API base URL: `http://127.0.0.1:8000`
   - Interactive docs: `http://127.0.0.1:8000/docs`

4. **Open the frontend**
   - Launch any HTML file (start with `frontend/index.html`) in a browser.
   - Since the frontend uses static files, you can double-click the file or run a lightweight static server (e.g., `python -m http.server` inside `frontend/`).

---

## Backend Overview
- **Database**: SQLite (`backend/philosopher.db`). `schema.sql` + `seed_data.sql` allow recreating the DB quickly.
- **Key Routes**:
  - `GET /courses` — list all courses with instructor, rating, cover image, and enrollment count.
  - `GET /courses/{id}` — detailed course info + lessons (with quiz and assignment metadata).
  - `GET /courses/{course_id}/quiz` + `POST /courses/{course_id}/quiz/submit` — quiz lifecycle.
  - `POST /enroll` — enroll a user into a course.
  - `POST /lessons/{lesson_id}/complete` — mark a lesson as completed.
  - `GET /users/{user_id}/dashboard` — aggregated view of progress, grades, certificates.
- **Authentication**: Simplified; login/register endpoints exist but the frontend mostly relies on localStorage.
- **Progress Calculations**: `_recompute_learning_progress` blends lesson completion (70%) with quiz performance (30%).

---

## Frontend Overview
- **index.html**: Hero banner and CTA; uses `assets/images/Index_img.png`.
- **explore.html** (`js/explore.js`): Fetches `/courses`, renders cards with cover images, and triggers enrollment POSTs when the user is logged in.
- **course-detail.html** (`js/course-detail.js`): Displays course meta, lessons, and triggers quiz/assignment flows.
- **course-player.html** (`js/course-player.js`): Embeds lesson videos (YouTube links) and auto-completes lessons when ≥90% of a video is watched.
- **profile.html** (`js/profile.js`): Shows user info, enrollment progress, grades, certificates; includes placeholders for social links.

The frontend stores logged-in user info in `localStorage` (under `user`) to simulate session state.

---

## Sample Data & Accounts
Seed data (from `seed_data.sql`) creates:
- **Users**: e.g., `sandee@example.com / password`
- **Courses**: Programming 1, Math 2, Chinese 1
- **Lessons/Assignments/Quizzes**: Minimal set covering typical LMS flows
- **Enrollment**: Pre-enrolled students so dashboards show non-zero progress

You can reset the DB by deleting `backend/philosopher.db` and re-running:
```bash
sqlite3 backend/philosopher.db < backend/schema.sql
sqlite3 backend/philosopher.db < backend/seed_data.sql
```

---

## Next Steps
- **Authentication**: Replace localStorage mock with real JWT/session handling.
- **File uploads & submissions**: Add endpoints/pages for assignments that accept student uploads.
- **Messaging / Announcements**: Build CRUD UI around the existing tables.
- **Testing**: Add unit/integration tests for backend services and contract tests for the frontend.

This project is intentionally lightweight but structured so that each module can be expanded into a production-grade component. Enjoy exploring and extending Philosopher! 🎓
