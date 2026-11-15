"""
Script to easily change/update any teacher's name in the ETIS database.

Usage:
    python backend/update_teacher.py "Current Teacher Name" "New Teacher Name"

Example:
    python backend/update_teacher.py "Dr. Arif Jamal" "Prof. Dr. Arif Jamal"

Or run without arguments for interactive mode:
    python backend/update_teacher.py
"""

import sqlite3
import sys
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "etis.db"

def update_teacher_name(old_name: str, new_name: str) -> bool:
    old_name = old_name.strip()
    new_name = new_name.strip()
    
    if not old_name or not new_name:
        print("[ERROR] Both old name and new name must be non-empty.")
        return False
        
    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()
    
    # Check if teacher exists (case-insensitive)
    teacher = cur.execute(
        "SELECT id, name, department, designation FROM invigilators WHERE LOWER(name) = LOWER(?)",
        (old_name,)
    ).fetchone()
    
    if not teacher:
        print(f"[ERROR] Teacher '{old_name}' was not found in the database.")
        print("\nClose matches or current teachers:")
        matches = cur.execute(
            "SELECT name FROM invigilators WHERE LOWER(name) LIKE ? LIMIT 5",
            (f"%{old_name.lower()}%",)
        ).fetchall()
        for m in matches:
            print(f"  - {m[0]}")
        con.close()
        return False
        
    teacher_id, current_exact_name, dept, desig = teacher
    
    try:
        cur.execute(
            "UPDATE invigilators SET name = ? WHERE id = ?",
            (new_name, teacher_id)
        )
        con.commit()
        print(f"\n[SUCCESS] Teacher updated successfully!")
        print(f"  ID: {teacher_id}")
        print(f"  Old Name: {current_exact_name}")
        print(f"  New Name: {new_name}")
        print(f"  Subject:  {dept}")
        print(f"  Rank:     {desig}")
        print("\nThe new name will immediately show up across the ETIS dashboard and seating plans.")
        con.close()
        return True
    except sqlite3.IntegrityError:
        print(f"[ERROR] A teacher with the name '{new_name}' already exists in the database.")
        con.close()
        return False

if __name__ == "__main__":
    if len(sys.argv) >= 3:
        old_n = sys.argv[1]
        new_n = sys.argv[2]
        update_teacher_name(old_n, new_n)
    else:
        print("=== ETIS Teacher Name Updater ===")
        old_n = input("Enter current teacher name to change: ").strip()
        new_n = input("Enter new teacher name: ").strip()
        if old_n and new_n:
            update_teacher_name(old_n, new_n)
        else:
            print("Operation canceled. Name cannot be blank.")
