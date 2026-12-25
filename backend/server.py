# =============================================================================
# ETIS FAQ ASSISTANT & TCP FAQ SERVER (backend/server.py)
# =============================================================================
# Upgraded smart FAQ engine for ETIS (Examination Timetable Information System)
# and Foundation University Islamabad (FUI) — Department of Software Engineering.
#
# How it works:
#   1. First checks direct menu selections (1–8) and greetings/exit.
#   2. Queries live SQLite data from `backend/etis.db` (published date sheet,
#      exam rules, halls, subjects) so answers stay up to date with faculty uploads.
#   3. Scores all natural-language questions against a rich University & Exam
#      knowledge base using keyword matching and returns the best answer.
#   4. Can run standalone as a TCP socket server on port 5000 OR be imported
#      directly by FastAPI (backend/main.py -> POST /api/contact/faq).
# =============================================================================
from __future__ import annotations

import json
import re
import socket
import sqlite3
import sys
from pathlib import Path

HOST = "0.0.0.0"
PORT = 5000
DB_PATH = Path(__file__).resolve().parent / "etis.db"


# -----------------------------------------------------------------------------
# LIVE DATABASE HELPERS (safe read-only; falls back cleanly if table is empty)
# -----------------------------------------------------------------------------
def _live_datesheet_summary() -> str:
    """Read the latest published date sheet from SQLite and format a helpful summary."""
    try:
        con = sqlite3.connect(DB_PATH)
        con.row_factory = sqlite3.Row
        row = con.execute(
            "SELECT payload, updated_at FROM published_datesheet WHERE id = 1"
        ).fetchone()
        con.close()
        if not row:
            return (
                "No date sheet has been uploaded yet by the Examination Cell.\n"
                "Once faculty generates and clicks 'Upload to Student Portal' on the Datesheet page, "
                "you can view and download it (CSV or PDF/Print) inside the Student Portal."
            )
        data = json.loads(row["payload"])
        sems = ", ".join(f"Sem {s}" for s in data.get("semesters", []))
        return (
            f"Latest Published Date Sheet: {data.get('exam_type', 'Examination')}\n"
            f"• Period: {data.get('start_date', 'TBD')} to {data.get('end_date', 'TBD')}\n"
            f"• Semesters: {sems or 'All'}\n"
            f"• Total Papers: {data.get('total_papers', 0)} across {data.get('total_exam_days', 0)} exam days\n"
            f"• Duration: {data.get('duration_minutes', 90)} minutes (starts at {data.get('start_time', '09:00')})\n"
            f"Open the Student Portal -> 'Date Sheet' tab to view the full timetable and download CSV/PDF."
        )
    except Exception:
        return (
            "You can view and download the latest published Date Sheet inside the Student Portal "
            "under the 'Date Sheet' tab (CSV and Print/PDF formats supported)."
        )


def _live_halls_summary() -> str:
    """Read active examination halls and published seating dates from SQLite."""
    try:
        con = sqlite3.connect(DB_PATH)
        con.row_factory = sqlite3.Row
        halls = con.execute(
            "SELECT name, building, capacity FROM halls ORDER BY id LIMIT 10"
        ).fetchall()
        pub_rows = con.execute(
            "SELECT day FROM published_seating ORDER BY day DESC LIMIT 5"
        ).fetchall()
        con.close()
        hall_lines = ", ".join(f"{h['name']} ({h['capacity']} seats)" for h in halls)
        pub_text = (
            ", ".join(r["day"] for r in pub_rows)
            if pub_rows
            else "Check Student Portal for newly uploaded dates"
        )
        return (
            "Examination Halls & Seating Arrangement:\n"
            f"• Available Halls: {hall_lines or 'LH-1 to LH-4 and Section Rooms A–C'}\n"
            f"• Published Seating Dates: {pub_text}\n"
            "• How to find your seat: Open Student Portal -> 'Seating Plan', pick the exam date "
            "and hall, then type your Roll Number (e.g. F23-BSSE-011) to highlight your exact seat."
        )
    except Exception:
        return (
            "Seating arrangements are uploaded by faculty from the Halls page. "
            "Sign in to the Student Portal -> 'Seating Plan' and search your Roll Number to highlight your seat."
        )


def _live_rules_summary() -> str:
    """Read active exam rules from SQLite."""
    try:
        con = sqlite3.connect(DB_PATH)
        con.row_factory = sqlite3.Row
        rows = con.execute(
            "SELECT code, title, severity FROM exam_rules WHERE is_active = 1 ORDER BY id LIMIT 6"
        ).fetchall()
        con.close()
        if not rows:
            raise ValueError("No rules found")
        bullets = "\n".join(f"• [{r['code']} · {r['severity']}] {r['title']}" for r in rows)
        return (
            "Active Examination Rules (Highlights):\n"
            f"{bullets}\n"
            "View all rules and descriptions in the Student Portal -> 'Exam Rules' tab."
        )
    except Exception:
        return (
            "Key Exam Rules:\n"
            "• Carry your printed Admit Card and original University Student ID card.\n"
            "• Arrive at least 15 minutes before the paper starts.\n"
            "• Mobile phones, smartwatches, and unauthorized devices are strictly prohibited.\n"
            "• Sit only in your assigned seat. Check the 'Rules' tab for the full list."
        )


# -----------------------------------------------------------------------------
# UNIVERSITY & ETIS KNOWLEDGE BASE (intent scoring)
# Each entry has:
#   - keywords: list of words/phrases scored against user question
#   - answer: string OR callable returning dynamic live answer
# -----------------------------------------------------------------------------
KNOWLEDGE_BASE = [
    {
        "keywords": ["date sheet", "datesheet", "timetable", "time table", "exam date", "schedule", "when are exams", "mid term", "midterm", "final term", "download date sheet"],
        "answer": _live_datesheet_summary,
    },
    {
        "keywords": ["seating", "seat", "hall", "room", "lh-1", "lh-2", "lh-3", "lh-4", "where is my exam", "find my seat", "row"],
        "answer": _live_halls_summary,
    },
    {
        "keywords": ["rule", "rules", "regulation", "policy", "guideline", "conduct", "allowed", "not allowed", "prohibited"],
        "answer": _live_rules_summary,
    },
    {
        "keywords": ["foundation university", "fui", "university", "campus", "islamabad", "rawalpindi", "about university", "location", "address", "department", "software engineering", "bsse"],
        "answer": (
            "Foundation University Islamabad (FUI) — Rawalpindi / Islamabad Campus:\n"
            "• Department: Software Engineering (BSSE, Semesters 1 to 8)\n"
            "• Exam Cell Office: Academic Block II, Room 204\n"
            "• Programs: Undergraduate & Graduate programs in Engineering, Computing, Management, Humanities & Health Sciences.\n"
            "• Recognized by HEC & accredited bodies (PEC/NCEAC as applicable by program).\n"
            "• Helpdesk: +92 (51) 515-1437 · Ext. 240 | examcell.se@fui.edu.pk"
        ),
    },
    {
        "keywords": ["etis", "about system", "what is etis", "student portal", "faculty portal", "how to use", "features"],
        "answer": (
            "ETIS (Examination Timetable Information System) manages end-to-end exams:\n"
            "• Faculty Portal: Generates date sheets, manages halls & seating plans, assigns invigilators, sets exam rules, tracks eligibility, and handles student inquiries.\n"
            "• Student Portal (/student-login): Read-only dashboard where students view & download the published Date Sheet, check their Seating Plan, read Exam Rules, and send/track inquiries."
        ),
    },
    {
        "keywords": ["admit card", "roll slip", "id card", "student id", "entry", "late", "early", "arrive", "reporting time", "15 minute"],
        "answer": (
            "Admit Card & Reporting Policy:\n"
            "• You MUST bring your printed Admit Card and original University Student ID card.\n"
            "• Digital photos or screenshots of ID/admit cards on phones are NOT accepted.\n"
            "• Report to your assigned hall at least 15 minutes before start time.\n"
            "• Entry closes strictly 20 minutes after paper distribution."
        ),
    },
    {
        "keywords": ["phone", "mobile", "smartwatch", "smart watch", "earbud", "bluetooth", "ufm", "cheating", "unfair means", "copying", "electronic", "device", "gadget"],
        "answer": (
            "Electronic Devices & Unfair Means (UFM) Policy:\n"
            "• Mobile phones, smartwatches, Bluetooth earpieces, and programmable devices are strictly prohibited inside the exam hall.\n"
            "• Possession of unauthorized material or communicating with peers triggers an immediate UFM case reported to the Examination Cell."
        ),
    },
    {
        "keywords": ["calculator", "stationery", "pen", "pencil", "bring", "formula sheet", "sharing"],
        "answer": (
            "Calculators & Stationery:\n"
            "• Only standard non-programmable scientific calculators are allowed for quantitative papers.\n"
            "• Bring your own pens, pencils, eraser, and ruler — sharing stationery or calculators during the exam is prohibited."
        ),
    },
    {
        "keywords": ["leave", "exit", "early exit", "finish early", "45 minute", "10 minute", "washroom", "bathroom"],
        "answer": (
            "Exam Hall Exit Policy:\n"
            "• No student may leave the exam hall during the first 45 minutes or the final 10 minutes of the paper, even if finished early.\n"
            "• Submit your answer script and sign the attendance sheet before leaving."
        ),
    },
    {
        "keywords": ["contact", "email", "phone number", "extension", "office", "hours", "timing", "helpdesk", "support", "call", "reach"],
        "answer": (
            "Examination Cell Contact Information:\n"
            "• Office: Academic Block II, Room 204, Foundation University Islamabad\n"
            "• Email: examcell.se@fui.edu.pk\n"
            "• Phone: +92 (51) 515-1437 · Ext. 240\n"
            "• Office Hours: Monday – Friday, 08:30 AM – 04:00 PM\n"
            "• For quick tracking, use the 'Send a Direct Inquiry' form — faculty sees it directly in the Students section."
        ),
    },
    {
        "keywords": ["clash", "conflict", "overlap", "two exams", "same day", "missing paper", "wrong subject", "issue", "problem", "complaint", "inquiry"],
        "answer": (
            "How to Report a Date Sheet Clash or Seating Issue:\n"
            "1. Open the 'Send a Direct Inquiry' box (or Student Portal -> Contact & Inquiries).\n"
            "2. Enter your Name, Registration No. (e.g. F23-BSSE-011), and Email.\n"
            "3. Describe the conflicting courses/dates or hall issue.\n"
            "4. Track its live status (Pending / Resolved) right inside your Student Portal."
        ),
    },
    {
        "keywords": ["register", "registration", "signup", "sign up", "create account", "login", "password", "roll no", "roll number", "registration format", "semester", "eligible"],
        "answer": (
            "Account Registration & Login Guide:\n"
            "• Eligible Semesters: BSSE Semesters 1 to 8.\n"
            "• Student Signup (/student-signup): Requires Registration No. in format F23-BSSE-011 (or SP24-BSSE-011), a valid @gmail.com address, and a password with 6+ chars, 1 uppercase letter & 1 number.\n"
            "• Faculty Signup (/signup): Uses a Faculty/Employee ID (e.g. FAC-101) and university or Gmail email.\n"
            "• Student and Faculty logins are strictly separated by role for security."
        ),
    },
    {
        "keywords": ["repeater", "repeat", "improve", "improvement", "backlog", "fail", "failed", "retake", "summer"],
        "answer": (
            "Repeater & Improvement Policy:\n"
            "• Repeater candidates sit with the regular semester cohort for their failed/improved course.\n"
            "• Faculty attaches repeater batches and roll numbers directly on the Datesheet page.\n"
            "• If you are repeating a course and don't see it or have a clash, submit an inquiry to the Exam Cell with the course code."
        ),
    },
    {
        "keywords": ["fee", "dues", "challan", "voucher", "unpaid", "blocked", "clearance", "defaulter", "not allowed to sit"],
        "answer": (
            "Fee / Dues Clearance & Exam Eligibility:\n"
            "• All semester dues must be cleared before appearing in final exams.\n"
            "• Students with unpaid dues may be marked ineligible by the Examination Cell and notified by email.\n"
            "• If you have already paid, bring your stamped bank challan to Room 204 or submit a direct inquiry."
        ),
    },
    {
        "keywords": ["attendance", "75%", "short attendance", "debar", "absent", "medical", "sick", "leave application"],
        "answer": (
            "Attendance & Medical Absence Policy:\n"
            "• Students generally must maintain the minimum required attendance (typically 75% per course) to sit in final exams.\n"
            "• In case of a genuine medical emergency during exams, submit an official medical certificate and application to the Exam Cell / HoD office within the university deadline."
        ),
    },
    {
        "keywords": ["gpa", "cgpa", "grade", "grading", "marks", "result", "recheck", "rechecking", "paper viewing", "transcript", "passing", "weightage"],
        "answer": (
            "Exams, Grading & Results:\n"
            "• Standard BSSE semester assessment includes Sessional/Quizzes/Assignments, Mid Term Exam, and Final Term Exam (plus Lab evaluations where applicable).\n"
            "• Papers are typically graded on a 4.00 GPA scale.\n"
            "• For paper viewing or rechecking requests after results are announced, apply to the Exam Cell within the notified window."
        ),
    },
    {
        "keywords": ["invigilator", "faculty", "teacher", "supervisor", "duty", "ratio", "1:30"],
        "answer": (
            "Invigilation Policy:\n"
            "• ETIS enforces a 1:30 invigilator-to-student ratio (minimum 1 invigilator per active exam hall).\n"
            "• Invigilators verify student ID/Admit Cards and mark attendance within the first 30 minutes of the exam."
        ),
    },
    {
        "keywords": ["library", "transport", "bus", "hostel", "scholarship", "financial aid", "cafeteria", "sports", "society", "clubs", "wifi", "cms", "lms"],
        "answer": (
            "Campus Facilities & Student Services at FUI:\n"
            "• Library: Quiet study spaces, textbooks, journals, and HEC digital library access.\n"
            "• Financial Aid & Scholarships: Merit-based, need-based, and HEC scholarships — contact the Student Affairs / Financial Aid office.\n"
            "• Transport & Hostels: Route and accommodation inquiries are handled by the Campus Administration office.\n"
            "• CMS / LMS / Portal issues: Contact the IT Helpdesk or visit Academic Block II."
        ),
    },
    {
        "keywords": ["courses", "subjects", "credit hours", "curriculum", "pf", "oop", "dsa", "dbms", "os", "scd", "fyp", "semester 1", "semester 2", "semester 3", "semester 4", "semester 5", "semester 6", "semester 7", "semester 8"],
        "answer": (
            "BS Software Engineering (BSSE) Core Curriculum Overview:\n"
            "• Sem 1–2: Programming Fundamentals, ICT, OOP, Discrete Structures, Intro to SE, Calculus, Linear Algebra.\n"
            "• Sem 3–4: DSA, Requirements Eng., DLD, DBMS, Software Design & Architecture, Operating Systems, HCI, Automata.\n"
            "• Sem 5–6: Software Construction (SCD), SPM, Computer Networks, Web Eng., SQE & Testing, Algorithms, Info Security, Mobile Dev.\n"
            "• Sem 7–8: Cloud Computing, Re-engineering, FYP-I & FYP-II, Electives, Professional Practices."
        ),
    },
    {
        "keywords": ["duration", "time", "how long", "minutes", "90", "150", "180"],
        "answer": (
            "Standard Exam Durations:\n"
            "• Mid Term Exam: Typically 90 minutes (1.5 hours).\n"
            "• Final Term Exam: Typically 150–180 minutes (2.5 to 3 hours).\n"
            "Check your published Date Sheet for exact start/end times for each course."
        ),
    },
]

# Quick menu mapping (kept synced with main.py FAQ_MENU_ITEMS)
MENU_MAP = {
    "1": lambda: _live_datesheet_summary(),
    "2": lambda: _live_halls_summary(),
    "3": lambda: _live_rules_summary(),
    "4": lambda: KNOWLEDGE_BASE[3]["answer"],   # About FUI / University
    "5": lambda: KNOWLEDGE_BASE[5]["answer"],   # Admit card & reporting policy
    "6": lambda: KNOWLEDGE_BASE[11]["answer"],  # Registration & portal login
    "7": lambda: KNOWLEDGE_BASE[9]["answer"],   # Exam Cell contact & hours
    "8": lambda: "Goodbye! Best of luck with your exams at Foundation University Islamabad!",
}


def get_faq_answer(question: str) -> str:
    """Return the smartest matching answer for a user's FAQ menu pick or free-text query."""
    raw = question.strip()
    if not raw:
        return "Please type a question or pick a number (1–8) from the menu above."

    q = raw.lower()
    clean = re.sub(r"[^\w\s-]", " ", q)
    tokens = set(clean.split())

    # 1. Exact menu number or exit command
    if q in MENU_MAP:
        ans = MENU_MAP[q]
        return ans() if callable(ans) else ans
    if q in ("exit", "quit", "bye", "goodbye"):
        return MENU_MAP["8"]()

    # 2. Friendly greetings / thanks / help
    if q in ("hi", "hello", "hey", "salam", "assalam", "assalam o alaikum", "aoa"):
        return (
            "Wa Alaikum Assalam / Hello! I'm the ETIS & FUI Exam Assistant.\n"
            "Ask me anything about:\n"
            "• Published Date Sheet & exam timings\n"
            "• Hall & Seating Plan\n"
            "• Exam Rules, Admit Card, UFM, & Calculators\n"
            "• Registration, Repeaters, Fees/Dues, Attendance, & GPA\n"
            "• Foundation University Islamabad (FUI), Campus Services, & Exam Cell contact."
        )
    if any(w in q for w in ("thank", "thanks", "shukriya", "helpful", "great", "awesome")):
        return "You're very welcome! Wishing you the best in your exams. Let me know if you need anything else."
    if q in ("help", "menu", "options", "?"):
        return (
            "Here are popular things you can ask me:\n"
            "1. Latest Date Sheet\n"
            "2. Seating Plan & Halls\n"
            "3. Exam Rules & Regulations\n"
            "4. About Foundation University Islamabad (FUI)\n"
            "5. Admit Card & Reporting Policy\n"
            "6. Account Registration & Roll No. Format\n"
            "7. Exam Cell Contact & Office Hours\n"
            "Or just type any question naturally!"
        )

    # 3. Weighted keyword scoring across the Knowledge Base
    best_score = 0
    best_entry = None
    for entry in KNOWLEDGE_BASE:
        score = 0
        for kw in entry["keywords"]:
            if " " in kw:
                if kw in clean:
                    score += 4  # Exact phrase match gets higher weight
            elif kw in tokens:
                score += 2      # Exact word match
            elif len(kw) >= 4 and kw in clean:
                score += 1      # Substring match for longer terms
        if score > best_score:
            best_score = score
            best_entry = entry

    if best_entry and best_score >= 2:
        ans = best_entry["answer"]
        return ans() if callable(ans) else ans

    # 4. Smart, helpful fallback instead of a dead-end message
    return (
        f"I couldn't find an exact match for \"{raw}\", but here are topics I can answer right away:\n"
        "• Date Sheet & Timings  • Seating Plan & Halls  • Exam Rules & UFM\n"
        "• Admit Card & Calculators  • Repeaters & Clashes  • Fees & Attendance\n"
        "• About FUI & Campus Services  • GPA & Rechecking  • Exam Cell Contact\n\n"
        "For personal or urgent cases, please submit the 'Send a Direct Inquiry' form and the Examination Cell will respond."
    )


def start_server():
    """Standalone TCP socket server (port 5000) used by backend/client.py and bridged by FastAPI."""
    s = None
    for res in socket.getaddrinfo(
        HOST, PORT, socket.AF_UNSPEC, socket.SOCK_STREAM, 0, socket.AI_PASSIVE
    ):
        af, socktype, proto, canonname, sa = res
        try:
            s = socket.socket(af, socktype, proto)
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        except OSError:
            s = None
            continue
        try:
            s.bind(sa)
            s.listen(5)
        except OSError:
            s.close()
            s = None
            continue
        break

    if s is None:
        print("Could not open socket")
        sys.exit(1)

    print(f"ETIS FAQ Server listening on port {PORT}...")
    while True:
        conn, addr = s.accept()
        with conn:
            print("Connected by", addr)
            while True:
                data = conn.recv(4096)
                if not data:
                    break
                question = data.decode("utf-8")
                reply = get_faq_answer(question)
                conn.sendall(reply.encode("utf-8"))
                if question.strip().lower() in ("8", "exit", "quit", "bye"):
                    break


if __name__ == "__main__":
    start_server()
