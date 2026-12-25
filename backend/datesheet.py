from contextlib import contextmanager
from datetime import date, datetime, time, timedelta
from pathlib import Path
import sqlite3
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/datesheet", tags=["Date Sheet"])

DB_PATH = Path(__file__).resolve().parent / "etis.db"


@contextmanager
def get_db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


# Default Software Engineering semester curriculum
INITIAL_SUBJECTS = {
    1: [
        {"code": "SE-111", "title": "Programming Fundamentals", "credits": "4 (3 + 1)"},
        {"code": "SE-112", "title": "Application of Information & Communication Technologies (ICT)", "credits": "3 (2 + 1)"},
        {"code": "MT-101", "title": "Calculus and Analytical Geometry", "credits": "3 (3 + 0)"},
        {"code": "PH-101", "title": "Applied Physics / Basic Science", "credits": "3 (3 + 0)"},
        {"code": "HU-101", "title": "English Composition & Comprehension", "credits": "3 (3 + 0)"},
        {"code": "HU-102", "title": "Islamic Studies / Ethics", "credits": "2 (2 + 0)"},
    ],
    2: [
        {"code": "SE-121", "title": "Object-Oriented Programming (OOP)", "credits": "4 (3 + 1)"},
        {"code": "SE-122", "title": "Discrete Structures", "credits": "3 (3 + 0)"},
        {"code": "SE-123", "title": "Introduction to Software Engineering", "credits": "3 (3 + 0)"},
        {"code": "HU-121", "title": "Communication & Presentation Skills", "credits": "3 (3 + 0)"},
        {"code": "MT-121", "title": "Linear Algebra", "credits": "3 (3 + 0)"},
        {"code": "HU-122", "title": "Pakistan Studies", "credits": "2 (2 + 0)"},
    ],
    3: [
        {"code": "SE-211", "title": "Data Structures and Algorithms (DSA)", "credits": "4 (3 + 1)"},
        {"code": "SE-212", "title": "Software Requirements Engineering", "credits": "3 (2 + 1)"},
        {"code": "SE-213", "title": "Digital Logic Design (DLD)", "credits": "3 (2 + 1)"},
        {"code": "MT-211", "title": "Probability and Statistics", "credits": "3 (3 + 0)"},
        {"code": "HU-211", "title": "Technical and Business Writing", "credits": "3 (3 + 0)"},
    ],
    4: [
        {"code": "SE-221", "title": "Database Management Systems (DBMS)", "credits": "4 (3 + 1)"},
        {"code": "SE-222", "title": "Software Design and Architecture", "credits": "3 (3 + 0)"},
        {"code": "SE-223", "title": "Operating Systems", "credits": "3 (2 + 1)"},
        {"code": "SE-224", "title": "Human-Computer Interaction (HCI)", "credits": "3 (2 + 1)"},
        {"code": "SE-225", "title": "Theory of Automata and Formal Languages", "credits": "3 (3 + 0)"},
    ],
    5: [
        {"code": "SE-311", "title": "Software Construction and Development", "credits": "3 (2 + 1)"},
        {"code": "SE-312", "title": "Software Project Management", "credits": "3 (2 + 1)"},
        {"code": "SE-313", "title": "Computer Networks", "credits": "3 (2 + 1)"},
        {"code": "SE-314", "title": "Web Engineering / Full-Stack Development", "credits": "3 (2 + 1)"},
        {"code": "SE-315", "title": "Computer Organization and Assembly Language", "credits": "3 (2 + 1)"},
    ],
    6: [
        {"code": "SE-321", "title": "Software Quality Engineering and Testing", "credits": "3 (2 + 1)"},
        {"code": "SE-322", "title": "Design and Analysis of Algorithms", "credits": "3 (3 + 0)"},
        {"code": "SE-323", "title": "Information Security", "credits": "3 (2 + 1)"},
        {"code": "SE-324", "title": "Mobile Application Development", "credits": "3 (2 + 1)"},
        {"code": "SE-325", "title": "Software Engineering Elective - I", "credits": "3 (3 + 0)"},
    ],
    7: [
        {"code": "SE-411", "title": "Software Re-engineering & Maintenance", "credits": "3 (3 + 0)"},
        {"code": "SE-412", "title": "Cloud Computing & Distributed Systems", "credits": "3 (2 + 1)"},
        {"code": "SE-413", "title": "Software Engineering Project - I", "credits": "2 (0 + 2)"},
        {"code": "SE-414", "title": "Software Engineering Elective - II", "credits": "3 (2 + 1)"},
        {"code": "SE-415", "title": "Professional Practices & Entrepreneurship", "credits": "2 (2 + 0)"},
    ],
    8: [
        {"code": "SE-421", "title": "Software Engineering Project - II", "credits": "4 (0 + 4)"},
        {"code": "SE-422", "title": "Software Engineering Elective - III", "credits": "3 (3 + 0)"},
        {"code": "SE-423", "title": "Software Engineering Elective - IV", "credits": "3 (3 + 0)"},
        {"code": "SE-424", "title": "Technology Management / Engineering Management", "credits": "3 (3 + 0)"},
    ],
}


def init_subjects_db():
    with get_db() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS subjects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                semester INTEGER NOT NULL CHECK(semester BETWEEN 1 AND 8),
                code TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                credits TEXT NOT NULL DEFAULT '3 (3 + 0)'
            )
            """
        )
        if not con.execute("SELECT 1 FROM subjects LIMIT 1").fetchone():
            to_insert = []
            for sem, courses in INITIAL_SUBJECTS.items():
                for c in courses:
                    to_insert.append((sem, c["code"], c["title"], c["credits"]))
            con.executemany(
                "INSERT INTO subjects (semester, code, title, credits) VALUES (?, ?, ?, ?)",
                to_insert,
            )


init_subjects_db()


def init_repeaters_db():
    with get_db() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS repeaters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                semester INTEGER NOT NULL CHECK(semester BETWEEN 1 AND 8),
                course_code TEXT NOT NULL,
                batch_label TEXT NOT NULL,
                student_count INTEGER NOT NULL DEFAULT 1 CHECK(student_count >= 1),
                roll_numbers TEXT NOT NULL DEFAULT ''
            )
            """
        )


init_repeaters_db()


def init_published_datesheet_db():
    with get_db() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS published_datesheet (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                payload TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


init_published_datesheet_db()


def get_all_subjects() -> dict[int, list[dict]]:
    """Fetch all subjects organized by semester from the SQLite database."""
    with get_db() as con:
        rows = con.execute("SELECT semester, code, title, credits FROM subjects ORDER BY semester, id").fetchall()

    data: dict[int, list[dict]] = {s: [] for s in range(1, 9)}
    for r in rows:
        data.setdefault(r["semester"], []).append({
            "code": r["code"],
            "title": r["title"],
            "credits": r["credits"],
        })
    return data


class SubjectsDict(dict):
    """Dynamic dict that automatically queries real-time subjects from SQLite."""
    def __getitem__(self, key):
        return get_all_subjects()[key]

    def __iter__(self):
        return iter(get_all_subjects())

    def items(self):
        return get_all_subjects().items()

    def values(self):
        return get_all_subjects().values()

    def keys(self):
        return get_all_subjects().keys()

    def get(self, key, default=None):
        return get_all_subjects().get(key, default)

    def __contains__(self, key):
        return key in get_all_subjects()


# Backward-compatible SUBJECTS accessor connected to DB
SUBJECTS = SubjectsDict()


class SubjectCreate(BaseModel):
    semester: int = Field(ge=1, le=8)
    code: str = Field(min_length=2, max_length=20)
    title: str = Field(min_length=2, max_length=120)
    credits: str = "3 (3 + 0)"


class RepeaterCreate(BaseModel):
    semester: int = Field(ge=1, le=8)
    course_code: str = Field(min_length=2, max_length=20)
    batch_label: str = Field(min_length=2, max_length=80)
    student_count: int = Field(default=1, ge=1, le=500)
    roll_numbers: str = Field(default="", max_length=300)


def get_all_repeaters(semester: int | None = None) -> list[dict]:
    """Fetch repeater entries from the SQLite database."""
    with get_db() as con:
        if semester is not None:
            rows = con.execute(
                "SELECT id, semester, course_code, batch_label, student_count, roll_numbers "
                "FROM repeaters WHERE semester = ? ORDER BY course_code, id",
                (semester,),
            ).fetchall()
        else:
            rows = con.execute(
                "SELECT id, semester, course_code, batch_label, student_count, roll_numbers "
                "FROM repeaters ORDER BY semester, course_code, id"
            ).fetchall()
    return [dict(r) for r in rows]


class DateSheetRequest(BaseModel):
    semesters: list[int] = Field(min_length=1)
    exam_type: Literal["Mid Term Exam", "Final Term Exam"] = "Mid Term Exam"
    start_date: date
    end_date: date | None = None
    start_time: str = "09:00"
    duration_minutes: int | None = None
    study_gap_days: int = Field(default=0, ge=0, le=14)
    skip_sundays: bool = True
    holidays: list[date] = Field(default_factory=list)
    subjects: dict[int, list[str]] | None = None


def next_exam_day(
    current: date,
    skip_sundays: bool,
    holidays: set[date],
) -> date:
    while current in holidays or (skip_sundays and current.weekday() == 6):
        current += timedelta(days=1)
    return current


@router.get("/subjects")
def get_subjects(semester: int):
    if semester < 1 or semester > 8:
        raise HTTPException(status_code=400, detail="Semester must be between 1 and 8.")

    with get_db() as con:
        rows = con.execute(
            "SELECT code, title, credits FROM subjects WHERE semester = ? ORDER BY id",
            (semester,),
        ).fetchall()

    return {"semester": semester, "subjects": [dict(r) for r in rows]}


@router.post("/subjects", status_code=201)
def add_subject(body: SubjectCreate):
    code = body.code.strip().upper()
    title = body.title.strip()
    credits = body.credits.strip() or "3 (3 + 0)"

    if not code or not title:
        raise HTTPException(status_code=400, detail="Course code and title cannot be blank.")

    with get_db() as con:
        try:
            cur = con.execute(
                "INSERT INTO subjects (semester, code, title, credits) VALUES (?, ?, ?, ?)",
                (body.semester, code, title, credits),
            )
            return {
                "success": True,
                "message": f"Subject '{title}' ({code}) added to Semester {body.semester} successfully.",
                "subject": {
                    "id": cur.lastrowid,
                    "semester": body.semester,
                    "code": code,
                    "title": title,
                    "credits": credits,
                },
            }
        except sqlite3.IntegrityError:
            raise HTTPException(status_code=409, detail=f"Subject with code '{code}' already exists.")


@router.delete("/subjects/{code}")
def delete_subject(code: str):
    code = code.strip().upper()
    with get_db() as con:
        cur = con.execute("DELETE FROM subjects WHERE UPPER(code) = ?", (code,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail=f"Subject with code '{code}' not found.")
    return {"success": True, "message": f"Subject '{code}' deleted successfully."}


@router.get("/repeaters")
def list_repeaters(semester: int | None = None):
    if semester is not None and (semester < 1 or semester > 8):
        raise HTTPException(status_code=400, detail="Semester must be between 1 and 8.")
    return {"repeaters": get_all_repeaters(semester)}


@router.post("/repeaters", status_code=201)
def add_repeater(body: RepeaterCreate):
    course_code = body.course_code.strip().upper()
    batch_label = body.batch_label.strip()
    roll_numbers = body.roll_numbers.strip()

    if not course_code or not batch_label:
        raise HTTPException(status_code=400, detail="Course code and batch label cannot be blank.")

    with get_db() as con:
        subject_row = con.execute(
            "SELECT code, title FROM subjects WHERE semester = ? AND UPPER(code) = ?",
            (body.semester, course_code),
        ).fetchone()
        if not subject_row:
            raise HTTPException(
                status_code=404,
                detail=f"Course '{course_code}' was not found in Semester {body.semester}.",
            )

        cur = con.execute(
            "INSERT INTO repeaters (semester, course_code, batch_label, student_count, roll_numbers) "
            "VALUES (?, ?, ?, ?, ?)",
            (body.semester, subject_row["code"], batch_label, body.student_count, roll_numbers),
        )

    return {
        "success": True,
        "message": (
            f"Added {body.student_count} repeater(s) ({batch_label}) to "
            f"Semester {body.semester} · {subject_row['code']}."
        ),
        "repeater": {
            "id": cur.lastrowid,
            "semester": body.semester,
            "course_code": subject_row["code"],
            "batch_label": batch_label,
            "student_count": body.student_count,
            "roll_numbers": roll_numbers,
        },
    }


@router.delete("/repeaters/{repeater_id}")
def delete_repeater(repeater_id: int):
    with get_db() as con:
        cur = con.execute("DELETE FROM repeaters WHERE id = ?", (repeater_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail=f"Repeater entry #{repeater_id} not found.")
    return {"success": True, "message": "Repeater entry removed successfully."}



@router.post("/generate")
def generate_datesheet(request: DateSheetRequest):
    all_subjects = get_all_subjects()
    semesters = sorted(set(request.semesters))

    if any(semester not in all_subjects for semester in semesters):
        raise HTTPException(status_code=400, detail="Select semesters from 1 to 8.")

    if request.end_date and request.end_date < request.start_date:
        raise HTTPException(status_code=400, detail="End date must be on or after start date.")

    try:
        exam_start = datetime.strptime(request.start_time, "%H:%M").time()
    except ValueError:
        raise HTTPException(status_code=400, detail="Start time must use HH:MM format.")

    if request.duration_minutes is not None:
        duration = request.duration_minutes
    else:
        duration = 90 if request.exam_type == "Mid Term Exam" else 150

    if duration < 30 or duration > 360:
        raise HTTPException(status_code=400, detail="Exam duration must be between 30 and 360 minutes.")

    holidays = set(request.holidays)
    selected_courses: dict[int, list[dict]] = {}

    for semester in semesters:
        available = all_subjects.get(semester, [])
        requested_codes = (request.subjects or {}).get(semester)

        if requested_codes is None:
            selected_courses[semester] = available.copy()
        else:
            chosen = [course for course in available if course["code"] in requested_codes]
            if not chosen:
                raise HTTPException(
                    status_code=400,
                    detail=f"Select at least one course for Semester {semester}.",
                )
            selected_courses[semester] = chosen

    # Load repeaters grouped by (semester, course_code).
    repeaters_by_key: dict[tuple[int, str], list[dict]] = {}
    for rep in get_all_repeaters():
        key = (rep["semester"], rep["course_code"].upper())
        repeaters_by_key.setdefault(key, []).append(rep)

    # Schedule one paper per selected semester on each exam day.
    remaining = {semester: list(courses) for semester, courses in selected_courses.items()}
    calendar_rows = []
    flat_datesheet = []
    current_date = next_exam_day(request.start_date, request.skip_sundays, holidays)

    while any(remaining.values()):
        if request.end_date and current_date > request.end_date:
            unfinished = [
                f"Semester {semester}: {len(courses)} paper(s)"
                for semester, courses in remaining.items()
                if courses
            ]
            raise HTTPException(
                status_code=400,
                detail=(
                    "The selected end date is too early for all papers. "
                    "Extend the end date or reduce the study gap. Remaining: "
                    + ", ".join(unfinished)
                ),
            )

        try:
            exam_start_dt = datetime.combine(current_date, exam_start)
            exam_end_dt = exam_start_dt + timedelta(minutes=duration)
        except OverflowError:
            raise HTTPException(status_code=400, detail="The exam time is invalid.")

        row = {
            "date": current_date.isoformat(),
            "day": current_date.strftime("%A"),
            "exams": {},
        }

        for semester in semesters:
            if not remaining[semester]:
                row["exams"][str(semester)] = None
                continue

            course = remaining[semester].pop(0)
            matching_repeaters = repeaters_by_key.get((semester, course["code"].upper()), [])
            exam = {
                "semester": semester,
                "exam_type": request.exam_type,
                "course_code": course["code"],
                "subject": course["title"],
                "credit_hours": course["credits"],
                "exam_date": current_date.isoformat(),
                "day": current_date.strftime("%A"),
                "start_time": exam_start_dt.strftime("%H:%M"),
                "end_time": exam_end_dt.strftime("%H:%M"),
                "duration_minutes": duration,
                "repeaters": matching_repeaters,
                "repeater_count": sum(r["student_count"] for r in matching_repeaters),
            }
            row["exams"][str(semester)] = exam
            flat_datesheet.append(exam)

        calendar_rows.append(row)

        current_date += timedelta(days=request.study_gap_days + 1)
        current_date = next_exam_day(current_date, request.skip_sundays, holidays)

    actual_end_date = date.fromisoformat(calendar_rows[-1]["date"]) if calendar_rows else request.start_date

    result = {
        "success": True,
        "exam_type": request.exam_type,
        "semesters": semesters,
        "start_date": calendar_rows[0]["date"] if calendar_rows else request.start_date.isoformat(),
        "end_date": actual_end_date.isoformat(),
        "total_exam_days": len(calendar_rows),
        "total_papers": len(flat_datesheet),
        "total_repeaters": sum(e["repeater_count"] for e in flat_datesheet),
        "duration_minutes": duration,
        "start_time": request.start_time,
        "calendar": calendar_rows,
        "datesheet": flat_datesheet,
    }

    # Save latest generated date sheet so students can view & download it read-only.
    import json as _json
    with get_db() as con:
        con.execute(
            """
            INSERT INTO published_datesheet (id, payload, updated_at)
            VALUES (1, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
                payload = excluded.payload,
                updated_at = CURRENT_TIMESTAMP
            """,
            (_json.dumps(result),),
        )

    return result


@router.get("/latest")
def get_latest_datesheet():
    """Return the latest generated/uploaded date sheet for the Student Portal (read-only)."""
    import json as _json
    with get_db() as con:
        row = con.execute(
            "SELECT payload, updated_at FROM published_datesheet WHERE id = 1"
        ).fetchone()
    if not row:
        return {"available": False, "updated_at": None, "datesheet": None}
    try:
        payload = _json.loads(row["payload"])
    except Exception:
        return {"available": False, "updated_at": None, "datesheet": None}
    return {
        "available": True,
        "updated_at": row["updated_at"],
        "datesheet": payload,
    }


@router.post("/publish")
def publish_datesheet(payload: dict):
    """Explicitly upload/publish the faculty's current generated date sheet to the Student Portal.

    Called by the 'Upload to Student Portal' button in frontend/src/pages/datesheet.tsx.
    Stores the full timetable JSON in SQLite table `published_datesheet` (row id = 1).
    """
    import json as _json
    if not isinstance(payload, dict) or not payload.get("datesheet"):
        raise HTTPException(
            status_code=400,
            detail="Generate a date sheet first before uploading to the Student Portal.",
        )

    with get_db() as con:
        con.execute(
            """
            INSERT INTO published_datesheet (id, payload, updated_at)
            VALUES (1, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(id) DO UPDATE SET
                payload = excluded.payload,
                updated_at = CURRENT_TIMESTAMP
            """,
            (_json.dumps(payload),),
        )
        row = con.execute(
            "SELECT updated_at FROM published_datesheet WHERE id = 1"
        ).fetchone()

    return {
        "success": True,
        "message": "Date sheet uploaded to the Student Portal successfully.",
        "updated_at": row["updated_at"] if row else None,
    }
