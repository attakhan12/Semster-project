"""Exam eligibility, fee/dues validation, and student notification routes for ETIS."""
from __future__ import annotations

import os
import smtplib
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from email.message import EmailMessage
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

DB_PATH = Path(__file__).resolve().parent / "etis.db"

router = APIRouter(prefix="/api/students", tags=["Students"])


@contextmanager
def _db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


def _init_table() -> None:
    with _db() as con:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS exam_students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                registration_no TEXT NOT NULL UNIQUE,
                email TEXT NOT NULL,
                semester INTEGER NOT NULL DEFAULT 1,
                dues_paid INTEGER NOT NULL DEFAULT 1,
                dues_amount REAL NOT NULL DEFAULT 0,
                exam_allowed INTEGER NOT NULL DEFAULT 1,
                reason TEXT NOT NULL DEFAULT '',
                notified_at TEXT DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )


_init_table()


class StudentCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    registration_no: str = Field(..., min_length=2, max_length=60)
    email: str = Field(..., min_length=5, max_length=120)
    semester: int = Field(1, ge=1, le=8)
    dues_paid: bool = True
    dues_amount: float = Field(0, ge=0)
    exam_allowed: bool = True
    reason: str = Field("", max_length=300)


class StudentUpdate(BaseModel):
    dues_paid: Optional[bool] = None
    dues_amount: Optional[float] = Field(None, ge=0)
    exam_allowed: Optional[bool] = None
    reason: Optional[str] = Field(None, max_length=300)


class NotifyPayload(BaseModel):
    custom_message: str = Field("", max_length=600)


def _row_to_dict(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "registration_no": row["registration_no"],
        "email": row["email"],
        "semester": row["semester"],
        "dues_paid": bool(row["dues_paid"]),
        "dues_amount": float(row["dues_amount"]),
        "exam_allowed": bool(row["exam_allowed"]),
        "reason": row["reason"],
        "notified_at": row["notified_at"],
        "created_at": row["created_at"],
    }


@router.get("")
def list_students():
    with _db() as con:
        rows = con.execute(
            "SELECT * FROM exam_students ORDER BY id DESC"
        ).fetchall()
    return [_row_to_dict(r) for r in rows]


@router.post("", status_code=201)
def create_student(payload: StudentCreate):
    with _db() as con:
        try:
            cur = con.execute(
                """
                INSERT INTO exam_students
                    (full_name, registration_no, email, semester, dues_paid, dues_amount, exam_allowed, reason)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    payload.full_name.strip(),
                    payload.registration_no.strip().upper(),
                    payload.email.strip().lower(),
                    payload.semester,
                    1 if payload.dues_paid else 0,
                    payload.dues_amount,
                    1 if payload.exam_allowed else 0,
                    payload.reason.strip(),
                ),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(
                status_code=409,
                detail="A student with this registration number already exists.",
            )
        row = con.execute(
            "SELECT * FROM exam_students WHERE id = ?", (cur.lastrowid,)
        ).fetchone()
    return _row_to_dict(row)


@router.put("/{student_id}")
def update_student(student_id: int, payload: StudentUpdate):
    with _db() as con:
        existing = con.execute(
            "SELECT * FROM exam_students WHERE id = ?", (student_id,)
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Student not found.")

        dues_paid = existing["dues_paid"] if payload.dues_paid is None else (1 if payload.dues_paid else 0)
        dues_amount = existing["dues_amount"] if payload.dues_amount is None else payload.dues_amount
        exam_allowed = existing["exam_allowed"] if payload.exam_allowed is None else (1 if payload.exam_allowed else 0)
        reason = existing["reason"] if payload.reason is None else payload.reason.strip()

        con.execute(
            """
            UPDATE exam_students
            SET dues_paid = ?, dues_amount = ?, exam_allowed = ?, reason = ?
            WHERE id = ?
            """,
            (dues_paid, dues_amount, exam_allowed, reason, student_id),
        )
        updated = con.execute(
            "SELECT * FROM exam_students WHERE id = ?", (student_id,)
        ).fetchone()
    return _row_to_dict(updated)


@router.post("/{student_id}/notify")
def notify_student(student_id: int, payload: NotifyPayload):
    with _db() as con:
        row = con.execute(
            "SELECT * FROM exam_students WHERE id = ?", (student_id,)
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Student not found.")

        student = _row_to_dict(row)
        status_label = "ALLOWED" if student["exam_allowed"] else "NOT ALLOWED"
        dues_note = (
            "All dues cleared."
            if student["dues_paid"]
            else f"Pending dues: PKR {student['dues_amount']:,.0f}."
        )
        reason_text = student["reason"] or (
            "Unpaid examination/semester dues." if not student["dues_paid"] else "Cleared by Examination Cell."
        )
        subject = f"ETIS Exam Eligibility Notice ({student['registration_no']}) - {status_label}"
        body = (
            payload.custom_message.strip()
            or f"Dear {student['full_name']} ({student['registration_no']}),\n\n"
            f"Your examination eligibility status for Semester {student['semester']} is: {status_label}.\n"
            f"{dues_note}\n"
            f"Remarks: {reason_text}\n\n"
            "Please contact the Examination Cell / Accounts Office immediately if you are marked NOT ALLOWED.\n\n"
            "Regards,\nETIS Examination Cell"
        )

        sent_via = "logged"
        smtp_host = os.getenv("SMTP_HOST")
        smtp_user = os.getenv("SMTP_USER")
        smtp_pass = os.getenv("SMTP_PASS")
        if smtp_host and smtp_user and smtp_pass:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = smtp_user
            msg["To"] = student["email"]
            msg.set_content(body)
            with smtplib.SMTP(smtp_host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as server:
                server.starttls()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
            sent_via = "smtp"

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
        con.execute(
            "UPDATE exam_students SET notified_at = ? WHERE id = ?",
            (now_str, student_id),
        )
        updated = con.execute(
            "SELECT * FROM exam_students WHERE id = ?", (student_id,)
        ).fetchone()

    return {
        "success": True,
        "sent_via": sent_via,
        "subject": subject,
        "body": body,
        "student": _row_to_dict(updated),
    }


@router.delete("/{student_id}")
def delete_student(student_id: int):
    with _db() as con:
        cur = con.execute("DELETE FROM exam_students WHERE id = ?", (student_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Student not found.")
    return {"success": True, "message": "Student removed."}
