
import sqlite3
import re
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from hall import router as hall_router
from datesheet import router as datesheet_router
from rules import router as rules_router
from students import router as students_router


import hashlib
import hmac
import secrets

# =========================================================
# APPLICATION
# =========================================================

app = FastAPI(
    title="ETIS Backend",
    description="Examination Timetable Information System",
    version="1.0.0",
)


# =========================================================
# CORS
# =========================================================

import os

_extra_origins = [
    origin.strip().rstrip("/")
    for origin in os.environ.get("FRONTEND_URL", "").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *_extra_origins,
    ],
    allow_origin_regex=r"https://.*\.up\.railway\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# DATABASE
# =========================================================

DATABASE_NAME = Path(__file__).resolve().parent / "etis.db"


def get_database():
    connection = sqlite3.connect(DATABASE_NAME)
    connection.row_factory = sqlite3.Row
    return connection

# =========================================================
# PASSWORD SECURITY
# =========================================================

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)

    password_hash = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        310000
    ).hex()

    return f"pbkdf2_sha256${salt}${password_hash}"


def verify_password(password: str, stored_password: str) -> bool:
    # Support passwords registered before this update.
    if not stored_password.startswith("pbkdf2_sha256$"):
        return hmac.compare_digest(password, stored_password)

    try:
        algorithm, salt, saved_hash = stored_password.split("$")

        if algorithm != "pbkdf2_sha256":
            return False

        calculated_hash = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            310000
        ).hex()

        return hmac.compare_digest(calculated_hash, saved_hash)

    except ValueError:
        return False

def create_database():
    connection = get_database()

    try:
        cursor = connection.cursor()

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                registration_no TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'student',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )

        connection.commit()

    finally:
        connection.close()


create_database()


# =========================================================
# USER DATA MODEL
# =========================================================

class SignupData(BaseModel):
    full_name: str
    registration_no: str
    email: str
    password: str
    role: str = "student"


class LoginData(BaseModel):
    email: str
    password: str
    # Optional role guard ("student" or "faculty") used by separate login portals.
    expected_role: str | None = None


# =========================================================
# HOME
# =========================================================

@app.get("/")
def home():
    return {
        "message": "ETIS Backend is running"
    }


# =========================================================
# HEALTH CHECK
# =========================================================

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database": "SQLite"
    }


# =========================================================
# SIGNUP
# =========================================================

@app.post("/api/signup")
def signup(user: SignupData):
    # Validation 1: Full Name
    full_name = user.full_name.strip()
    if not full_name:
        return {"success": False, "message": "Please enter your full name."}
    if any(char.isdigit() for char in full_name):
        return {
            "success": False,
            "message": "Full name must only contain alphabet letters and spaces (numbers are not allowed)."
        }
    if len(full_name) < 3:
        return {"success": False, "message": "Full name must be at least 3 characters long."}
    if not re.match(r"^[a-zA-Z\s.'-]+$", full_name):
        return {
            "success": False,
            "message": "Full name can only contain alphabet letters, dots, hyphens, and spaces."
        }

    # Normalize & validate account role so faculty and student accounts stay strictly separated.
    role = (user.role or "student").strip().lower()
    if role not in ("student", "faculty", "admin"):
        return {"success": False, "message": "Invalid account role specified."}

    # Validation 2: Registration / Faculty ID
    registration_no = user.registration_no.strip().upper()
    if not registration_no:
        return {
            "success": False,
            "message": "Please enter your Faculty ID." if role == "faculty" else "Please enter your registration number.",
        }
    if role == "student":
        # Student format: F23-BSSE-011 / SP24-BSSE-011
        if not re.match(r"^[A-Z]{1,3}\d{2}-[A-Z]+-\d{3}$", registration_no):
            return {
                "success": False,
                "message": "Registration number must follow the format: F23-BSSE-011 (Session & Year - Program - Roll Number)."
            }
    else:
        # Faculty format: e.g. FAC-001, EMP-102, FUI-SE-01 (letters, digits, hyphens, min 3 chars)
        if not re.match(r"^[A-Z0-9-]{3,24}$", registration_no):
            return {
                "success": False,
                "message": "Faculty ID must be 3–24 characters using letters, numbers, or hyphens (e.g. FAC-101)."
            }

    # Validation 3: Email (Students require Gmail; Faculty accept university or Gmail addresses)
    email = user.email.strip().lower()
    if not email:
        return {"success": False, "message": "Please enter your email."}
    if role == "student":
        if not re.match(r"^[a-zA-Z0-9._%+-]+@gmail\.com$", email):
            return {
                "success": False,
                "message": "Students must register with a valid Gmail address ending with @gmail.com."
            }
    else:
        if not re.match(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$", email):
            return {
                "success": False,
                "message": "Please enter a valid faculty email address."
            }

    # Validation 4: Password
    password = user.password
    if not password:
        return {"success": False, "message": "Please enter your password."}
    if len(password) < 6:
        return {"success": False, "message": "Password must be at least 6 characters long."}
    if not re.search(r"[a-zA-Z]", password) or not re.search(r"[0-9]", password):
        return {"success": False, "message": "Password must contain both alphabet letters and numbers."}
    if not re.search(r"[A-Z]", password):
        return {"success": False, "message": "Password must contain at least one uppercase letter (A-Z)."}

    connection = get_database()

    try:
        cursor = connection.cursor()

        cursor.execute(
            """
            INSERT INTO users (
                full_name,
                registration_no,
                email,
                password,
                role
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                full_name,
                registration_no,
                email,
                hash_password(password),
                role,
            )
        )

        connection.commit()

        return {
            "success": True,
            "message": "Account created successfully.",
            "user_id": cursor.lastrowid
        }

    except sqlite3.IntegrityError as error:
        error_message = str(error).lower()

        if "email" in error_message:
            message = "This email is already registered."
        elif "registration_no" in error_message:
            message = (
                "This registration number "
                "is already registered."
            )
        else:
            message = "This user already exists."

        return {
            "success": False,
            "message": message
        }

    finally:
        connection.close()



# =========================================================
# LOGIN
# =========================================================

@app.post("/api/login")
def login(user: LoginData):
    connection = get_database()

    try:
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT id, full_name, registration_no, email, password, role
            FROM users
            WHERE LOWER(email) = LOWER(?)
            """,
            (user.email.strip(),)
        )

        existing_user = cursor.fetchone()

        if not existing_user:
            return {
                "success": False,
                "message": "Invalid email or password."
            }

        if not verify_password(
            user.password,
            existing_user["password"]
        ):
            return {
                "success": False,
                "message": "Invalid email or password."
            }

        # Upgrade an older plain-text password after successful login.
        if not existing_user["password"].startswith("pbkdf2_sha256$"):
            cursor.execute(
                """
                UPDATE users
                SET password = ?
                WHERE id = ?
                """,
                (
                    hash_password(user.password),
                    existing_user["id"]
                )
            )
            connection.commit()

        # Enforce portal separation when expected_role is supplied by Student/Faculty login pages.
        account_role = (existing_user["role"] or "student").strip().lower()
        if user.expected_role:
            expected = user.expected_role.strip().lower()
            if expected == "student" and account_role != "student":
                return {
                    "success": False,
                    "message": "This is a Faculty/Admin account. Please sign in through the Faculty Login page."
                }
            if expected == "faculty" and account_role == "student":
                return {
                    "success": False,
                    "message": "This is a Student account. Please sign in through the Student Portal Login page."
                }

        return {
            "success": True,
            "message": "Login successful.",
            "user": {
                "id": existing_user["id"],
                "full_name": existing_user["full_name"],
                "registration_no": existing_user["registration_no"],
                "email": existing_user["email"],
                "role": account_role
            }
        }

    finally:
        connection.close()
# =========================================================
# GET ALL USERS
# =========================================================

@app.get("/api/users")
def get_users():
    connection = get_database()

    try:
        cursor = connection.cursor()

        cursor.execute(
            """
            SELECT
                id,
                full_name,
                registration_no,
                email,
                role,
                created_at
            FROM users
            ORDER BY id DESC
            """
        )

        users = cursor.fetchall()

        return [dict(user) for user in users]

    finally:
        connection.close()


# =========================================================
# DELETE USER
# =========================================================

@app.delete("/api/users/{user_id}")
def delete_user(user_id: int):
    connection = get_database()

    try:
        cursor = connection.cursor()

        cursor.execute(
            "DELETE FROM users WHERE id = ?",
            (user_id,)
        )

        connection.commit()

        if cursor.rowcount == 0:
            return {
                "success": False,
                "message": "User not found."
            }

        return {
            "success": True,
            "message": "User deleted successfully."
        }

    finally:
        connection.close()


# =========================================================
# DATE SHEET MODULE
# =========================================================

app.include_router(datesheet_router)


app.include_router(hall_router)


app.include_router(rules_router)


app.include_router(students_router)


# =========================================================
# CONTACT & FAQ CHATBOT MODULE (bridges client.py / server.py)
# =========================================================
# Change-effect labels:
# - FAQ_MENU_ITEMS controls menu entries returned to the frontend.
# - Socket host/port/timeout must stay aligned with server.py.
# - ContactMessageRequest fields must stay aligned with the frontend JSON and SQLite insert.

import socket as _socket
from server import get_faq_answer

# Change/add menu objects to change /api/contact/menu; frontend menu id strings are used as chatbot selections.
FAQ_MENU_ITEMS = [
    {"id": "1", "question": "What is the latest published date sheet?"},
    {"id": "2", "question": "How do I find my hall and seating plan?"},
    {"id": "3", "question": "What are the examination rules?"},
    {"id": "4", "question": "Tell me about Foundation University Islamabad (FUI)"},
    {"id": "5", "question": "What is the admit card & reporting policy?"},
    {"id": "6", "question": "How do I register / login (Student vs Faculty)?"},
    {"id": "7", "question": "How can I contact the Examination Cell?"},
    {"id": "8", "question": "Exit"},
]


class FaqRequest(BaseModel):
    # Changing max length/validation here requires matching frontend input handling.
    question: str


class ContactMessageRequest(BaseModel):
    name: str
    registration_no: str = ""
    email: str
    subject: str
    message: str


def _query_socket_server(question: str) -> str | None:
    """Attempt to query the standalone TCP FAQ server (server.py on port 5000).
    Change the IP or port to match server.py; changing timeout changes how long FastAPI waits.
    """
    try:
        with _socket.create_connection(("127.0.0.1", 5000), timeout=1.0) as sock:
            sock.sendall(question.encode("utf-8"))
            data = sock.recv(1024)
            if data:
                return data.decode("utf-8")
    except OSError:
        return None
    return None


@app.get("/api/contact/menu")
def get_contact_faq_menu():
    return {"menu": FAQ_MENU_ITEMS}


@app.post("/api/contact/faq")
def ask_contact_faq(payload: FaqRequest):
    # Changing fallback text here changes the FastAPI response when no socket server is available.
    question = payload.question.strip()
    if not question:
        return {
            "answer": "Please select a question from the menu (1-5) or type your question.",
            "source": "validation",
        }

    socket_reply = _query_socket_server(question)
    if socket_reply is not None:
        return {"answer": socket_reply, "source": "socket_server"}

    return {"answer": get_faq_answer(question), "source": "server_module"}


def _ensure_contact_messages_table(cursor) -> None:
    """Create contact_messages table if missing and safely add status column for older DBs."""
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS contact_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            registration_no TEXT,
            email TEXT NOT NULL,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    try:
        cursor.execute("ALTER TABLE contact_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'Pending'")
    except sqlite3.OperationalError:
        pass


class InquiryStatusUpdate(BaseModel):
    status: str


@app.post("/api/contact/message")
def submit_contact_message(payload: ContactMessageRequest):
    """Store a new inquiry submitted from the Student Portal or Contact page."""
    if not payload.name.strip() or not payload.email.strip() or not payload.message.strip():
        return {"success": False, "message": "Name, email, and message are required."}

    connection = get_database()
    try:
        cursor = connection.cursor()
        _ensure_contact_messages_table(cursor)
        cursor.execute(
            """
            INSERT INTO contact_messages (name, registration_no, email, subject, message, status)
            VALUES (?, ?, ?, ?, ?, 'Pending')
            """,
            (
                payload.name.strip(),
                payload.registration_no.strip(),
                payload.email.strip(),
                payload.subject.strip() or "General Inquiry",
                payload.message.strip(),
            ),
        )
        connection.commit()
        return {
            "success": True,
            "message": "Your message has been sent to the Examination Cell.",
        }
    finally:
        connection.close()


@app.get("/api/contact/messages")
def get_contact_messages(email: str = "", registration_no: str = ""):
    """Return submitted student inquiries.

    - Used by the Faculty Dashboard (Students section) without filters to show all inquiries.
    - Used by the Student Portal with `email` to show only that student's submitted issues.
    """
    connection = get_database()
    try:
        cursor = connection.cursor()
        _ensure_contact_messages_table(cursor)
        query = (
            "SELECT id, name, registration_no, email, subject, message, status, created_at "
            "FROM contact_messages WHERE 1=1"
        )
        params = []
        if email.strip():
            query += " AND LOWER(email) = LOWER(?)"
            params.append(email.strip())
        elif registration_no.strip():
            query += " AND UPPER(registration_no) = UPPER(?)"
            params.append(registration_no.strip())
        query += " ORDER BY id DESC"
        rows = cursor.execute(query, params).fetchall()
        return {"messages": [dict(r) for r in rows]}
    finally:
        connection.close()


@app.patch("/api/contact/messages/{message_id}")
def update_contact_message_status(message_id: int, payload: InquiryStatusUpdate):
    """Allow faculty to mark a student inquiry as Pending or Resolved."""
    new_status = payload.status.strip().title()
    if new_status not in ("Pending", "Resolved"):
        return {"success": False, "message": "Status must be 'Pending' or 'Resolved'."}

    connection = get_database()
    try:
        cursor = connection.cursor()
        _ensure_contact_messages_table(cursor)
        cursor.execute(
            "UPDATE contact_messages SET status = ? WHERE id = ?",
            (new_status, message_id),
        )
        connection.commit()
        if cursor.rowcount == 0:
            return {"success": False, "message": "Inquiry not found."}
        return {"success": True, "id": message_id, "status": new_status}
    finally:
        connection.close()