"""
Script to easily add a new subject to the ETIS database.

Usage:
    python backend/add_subject.py <semester_number 1-8> "<course_code>" "<course_title>" ["<credits>"]

Example:
    python backend/add_subject.py 5 "SE-326" "DevOps & Cloud Computing" "3 (2 + 1)"

Or run without arguments for interactive mode:
    python backend/add_subject.py
"""

import sqlite3
import sys
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "etis.db"

def add_subject(semester: int, code: str, title: str, credits: str = "3 (3 + 0)") -> bool:
    code = code.strip().upper()
    title = title.strip()
    credits = credits.strip() or "3 (3 + 0)"

    if semester < 1 or semester > 8:
        print(f"[ERROR] Semester must be between 1 and 8 (got {semester}).")
        return False

    if not code or not title:
        print("[ERROR] Course code and title cannot be blank.")
        return False

    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()

    try:
        cur.execute(
            "INSERT INTO subjects (semester, code, title, credits) VALUES (?, ?, ?, ?)",
            (semester, code, title, credits),
        )
        con.commit()
        print(f"\n[SUCCESS] New subject added to database!")
        print(f"  Semester: {semester}")
        print(f"  Code:     {code}")
        print(f"  Title:    {title}")
        print(f"  Credits:  {credits}")
        print("\nThis subject will immediately appear in the Date Sheet and Hall pages!")
        con.close()
        return True
    except sqlite3.IntegrityError:
        print(f"[ERROR] A subject with course code '{code}' already exists in the database.")
        con.close()
        return False


if __name__ == "__main__":
    if len(sys.argv) >= 4:
        sem = int(sys.argv[1])
        c_code = sys.argv[2]
        c_title = sys.argv[3]
        c_credits = sys.argv[4] if len(sys.argv) >= 5 else "3 (3 + 0)"
        add_subject(sem, c_code, c_title, c_credits)
    else:
        print("=== ETIS Add New Subject ===")
        try:
            sem_input = input("Enter semester number (1-8): ").strip()
            if not sem_input:
                sys.exit(0)
            sem = int(sem_input)
            c_code = input("Enter course code (e.g. SE-330): ").strip()
            c_title = input("Enter course title (e.g. Cloud Automation): ").strip()
            c_credits = input("Enter credit hours [default: 3 (3 + 0)]: ").strip() or "3 (3 + 0)"
            add_subject(sem, c_code, c_title, c_credits)
        except (ValueError, KeyboardInterrupt):
            print("\nOperation canceled.")
