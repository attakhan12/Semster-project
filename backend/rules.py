"""Examination Rules and Regulations CRUD and seeding for ETIS.

Change notes:
- DB_PATH controls the SQLite file used for every rules operation.
- SEED_RULES is inserted only when exam_rules is empty.
- Pydantic Field limits control accepted create/update lengths.
"""
from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Literal, Optional

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

DB_PATH = Path(__file__).resolve().parent / "etis.db"
# Change the Path above to another database file to isolate rules data.
# Moving it outside backend/etis.db changes where rule records are read/written.

router = APIRouter(prefix="/api/rules", tags=["Rules"])

# Change an SEED_RULES tuple to change the default rule inserted for an empty table.
# Tuple order: code, title, category, severity, applies_to, description, is_active.
SEED_RULES = [
    (
        "R-01",
        "Mandatory Admit Card & University ID",
        "Student Conduct",
        "Mandatory",
        "All Students",
        "Every candidate must carry a valid printed Admit Card and original University Student ID card to enter the examination hall. Digital photos on phones are not accepted.",
        1,
    ),
    (
        "R-02",
        "15-Minute Early Reporting Policy",
        "Student Conduct",
        "Mandatory",
        "All Students",
        "Students must be seated in their assigned examination hall at least 15 minutes before the scheduled start time. Entry is strictly closed 20 minutes after paper distribution.",
        1,
    ),
    (
        "R-03",
        "Zero Electronic Devices & Smartwatches",
        "Unfair Means",
        "Strict",
        "All Students",
        "Mobile phones, smartwatches, Bluetooth earpieces, and programmable devices are strictly prohibited inside the examination hall. Possession constitutes an Unfair Means (UFM) case.",
        1,
    ),
    (
        "R-04",
        "Fixed Seating & Row Interleaving Policy",
        "Seating & Hall",
        "Mandatory",
        "All Students",
        "Candidates must sit strictly on the seat allocated to their Roll Number in the Hall Seating Plan. Unauthorized seat swapping is treated as a disciplinary violation.",
        1,
    ),
    (
        "R-05",
        "1:30 Invigilator-to-Student Ratio",
        "Invigilation",
        "Mandatory",
        "Invigilators",
        "Each active examination hall must have at least 1 invigilator for every 30 students (minimum 1 invigilator per hall). Invigilators must verify attendance sheets within the first 30 minutes.",
        1,
    ),
    (
        "R-06",
        "Non-Programmable Calculators Only",
        "Grading & Papers",
        "Advisory",
        "All Students",
        "Only standard non-programmable scientific calculators are permitted for quantitative papers. Sharing of calculators, stationery, or formula sheets during the exam is not allowed.",
        1,
    ),
    (
        "R-07",
        "No Early Exit in First 45 Minutes",
        "Seating & Hall",
        "Strict",
        "All Students",
        "No candidate is allowed to leave the examination hall during the first 45 minutes or the final 10 minutes of the examination, even if the paper is completed early.",
        1,
    ),
    (
        "R-08",
        "Unfair Means (UFM) Reporting Protocol",
        "Unfair Means",
        "Strict",
        "Invigilators",
        "If any candidate is found with unauthorized material or communicating with peers, the invigilator must confiscate the evidence immediately, mark the answer script, and submit a UFM report to the Exam Cell.",
        1,
    ),
]


@contextmanager
def get_db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


def ensure_rules_table(con: sqlite3.Connection) -> None:
    # Change CREATE TABLE columns only with matching models/routes; changing column names
    # or types without updating the SQL below can break create/update/list operations.
    cur = con.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS exam_rules (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT NOT NULL,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            severity TEXT NOT NULL DEFAULT 'Mandatory',
            applies_to TEXT NOT NULL DEFAULT 'All Students',
            description TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        """
    )
    count = cur.execute("SELECT COUNT(*) FROM exam_rules").fetchone()[0]
    if count == 0:
        cur.executemany(
            """
            INSERT INTO exam_rules (code, title, category, severity, applies_to, description, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            SEED_RULES,
        )


class RuleCreate(BaseModel):
    # Change a Field limit or Literal value to accept/reject different API payloads.
    # Frontend form options should be kept consistent with severity Literal values.
    code: str = Field(..., min_length=1, max_length=20)
    title: str = Field(..., min_length=2, max_length=160)
    category: str = Field(..., min_length=2, max_length=60)
    severity: Literal["Mandatory", "Strict", "Advisory"] = "Mandatory"
    applies_to: str = Field(default="All Students", max_length=60)
    description: str = Field(..., min_length=5, max_length=1000)
    is_active: bool = True


class RuleUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=1, max_length=20)
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[str] = Field(default=None, min_length=2, max_length=60)
    severity: Optional[Literal["Mandatory", "Strict", "Advisory"]] = None
    applies_to: Optional[str] = Field(default=None, max_length=60)
    description: Optional[str] = Field(default=None, min_length=5, max_length=1000)
    is_active: Optional[bool] = None


@router.get("")
def list_rules(
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
):
    # category/search use backend filtering. Changing SQL matching or columns changes API results.
    with get_db() as con:
        ensure_rules_table(con)
        query = "SELECT * FROM exam_rules WHERE 1=1"
        params: list[object] = []

        if category and category.lower() != "all":
            query += " AND category = ?"
            params.append(category)

        if search and search.strip():
            q = f"%{search.strip()}%"
            query += " AND (code LIKE ? OR title LIKE ? OR description LIKE ? OR category LIKE ?)"
            params.extend([q, q, q, q])

        query += " ORDER BY id ASC"
        rows = [dict(r) for r in con.execute(query, params).fetchall()]
        for r in rows:
            r["is_active"] = bool(r["is_active"])
        return {"rules": rows}


@router.post("")
def create_rule(payload: RuleCreate):
    # Change payload field mapping below to store renamed/extra fields; extra fields also need DB columns.
    with get_db() as con:
        ensure_rules_table(con)
        cur = con.cursor()
        cur.execute(
            """
            INSERT INTO exam_rules (code, title, category, severity, applies_to, description, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.code.strip().upper(),
                payload.title.strip(),
                payload.category.strip(),
                payload.severity,
                payload.applies_to.strip() or "All Students",
                payload.description.strip(),
                1 if payload.is_active else 0,
            ),
        )
        new_id = cur.lastrowid
        row = dict(con.execute("SELECT * FROM exam_rules WHERE id = ?", (new_id,)).fetchone())
        row["is_active"] = bool(row["is_active"])
        return {"success": True, "rule": row}


@router.put("/{rule_id}")
def update_rule(rule_id: int, payload: RuleUpdate):
    # Changing the optional fields or UPDATE mapping changes which properties can be edited.
    with get_db() as con:
        ensure_rules_table(con)
        existing = con.execute("SELECT * FROM exam_rules WHERE id = ?", (rule_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Rule not found")

        updates: list[str] = []
        params: list[object] = []

        if payload.code is not None:
            updates.append("code = ?")
            params.append(payload.code.strip().upper())
        if payload.title is not None:
            updates.append("title = ?")
            params.append(payload.title.strip())
        if payload.category is not None:
            updates.append("category = ?")
            params.append(payload.category.strip())
        if payload.severity is not None:
            updates.append("severity = ?")
            params.append(payload.severity)
        if payload.applies_to is not None:
            updates.append("applies_to = ?")
            params.append(payload.applies_to.strip())
        if payload.description is not None:
            updates.append("description = ?")
            params.append(payload.description.strip())
        if payload.is_active is not None:
            updates.append("is_active = ?")
            params.append(1 if payload.is_active else 0)

        if updates:
            params.append(rule_id)
            con.execute(f"UPDATE exam_rules SET {', '.join(updates)} WHERE id = ?", params)

        row = dict(con.execute("SELECT * FROM exam_rules WHERE id = ?", (rule_id,)).fetchone())
        row["is_active"] = bool(row["is_active"])
        return {"success": True, "rule": row}


@router.delete("/{rule_id}")
def delete_rule(rule_id: int):
    with get_db() as con:
        ensure_rules_table(con)
        cur = con.execute("DELETE FROM exam_rules WHERE id = ?", (rule_id,))
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Rule not found")
        return {"success": True, "message": "Rule deleted successfully."}
