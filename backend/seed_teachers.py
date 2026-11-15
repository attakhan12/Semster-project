import sqlite3
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(backend_dir))

from hall import SEED_INVIGILATORS, DB_PATH

def migrate():
    con = sqlite3.connect(DB_PATH)
    cur = con.cursor()
    
    print(f"Seeding {len(SEED_INVIGILATORS)} real teachers into {DB_PATH}...")
    
    # Replace old dummy teachers with the 56 real teachers
    cur.execute("DELETE FROM invigilators")
    cur.executemany(
        "INSERT INTO invigilators(name, department, designation, active) VALUES(?, ?, ?, 1)",
        SEED_INVIGILATORS
    )
    
    # Remove test dummy accounts with invalid numeric full names
    cur.execute("DELETE FROM users WHERE full_name IN ('123', '1235')")
    
    # Reset old test plan
    cur.execute("DELETE FROM plans")
    
    con.commit()
    
    count = cur.execute("SELECT COUNT(*) FROM invigilators").fetchone()[0]
    print(f"Successfully seeded {count} teachers in the database!")
    
    # Print sample
    first_few = cur.execute("SELECT id, name, department, designation FROM invigilators LIMIT 5").fetchall()
    for row in first_few:
        print(f"ID {row[0]}: {row[1]} | {row[2]} ({row[3]})")
    
    con.close()

if __name__ == "__main__":
    migrate()
