// FRONTEND STUDENT PORTAL: Read-only portal for students to view/download date sheet, seating plan, exam rules, and submit/check inquiries.
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  Download,
  Eye,
  GraduationCap,
  LogOut,
  Mail,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import { apiUrl } from "../config/api";
import "../datesheet.css";
import "../student.css";

type TabKey = "datesheet" | "seating" | "rules" | "contact";

interface StudentUser {
  id: number;
  full_name: string;
  registration_no: string;
  email: string;
  role: string;
}

interface RepeaterItem {
  id: number;
  semester: number;
  course_code: string;
  batch_label: string;
  student_count: number;
  roll_numbers: string;
}

interface ExamItem {
  semester: number;
  exam_type: string;
  course_code: string;
  subject: string;
  credit_hours: string;
  exam_date: string;
  day: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  repeaters?: RepeaterItem[];
  repeater_count?: number;
}

interface CalendarRow {
  date: string;
  day: string;
  exams: Record<string, ExamItem | null>;
}

interface PublishedDatesheet {
  exam_type: string;
  semesters: number[];
  start_date: string;
  end_date: string;
  total_exam_days: number;
  total_papers: number;
  duration_minutes: number;
  start_time: string;
  calendar?: CalendarRow[];
  datesheet: ExamItem[];
}

interface Hall {
  id: number;
  name: string;
  building: string;
  kind: string;
  capacity: number;
}

interface Invigilator {
  id: number;
  name: string;
  department: string;
  designation: string;
}

interface Seat {
  roll: string;
  section: string;
}

interface SeatingPlan {
  date: string;
  hall: Hall;
  rows: (Seat | null)[][];
  students: number;
  invigilators: Invigilator[];
  sections: string[];
  exam_name: string;
  exam_subject: string;
}

interface ExamRule {
  id: number;
  code: string;
  title: string;
  category: string;
  severity: "Mandatory" | "Strict" | "Advisory";
  applies_to: string;
  description: string;
  is_active: boolean;
}

interface Inquiry {
  id: number;
  name: string;
  registration_no: string;
  email: string;
  subject: string;
  message: string;
  status?: string;
  created_at: string;
}

const formatDate = (value: string) => {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function StudentPortal() {
  const navigate = useNavigate();

  const [student, setStudent] = useState<StudentUser | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("datesheet");

  // Date Sheet state
  const [dsData, setDsData] = useState<PublishedDatesheet | null>(null);
  const [dsUpdatedAt, setDsUpdatedAt] = useState<string | null>(null);
  const [dsLoading, setDsLoading] = useState(true);
  const [dsSemester, setDsSemester] = useState<string>("all");

  // Seating state
  const [halls, setHalls] = useState<Hall[]>([]);
  const [scheduledDates, setScheduledDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [selectedHallId, setSelectedHallId] = useState<number | null>(null);
  const [seating, setSeating] = useState<SeatingPlan | null>(null);
  const [seatingLoading, setSeatingLoading] = useState(false);
  const [rollSearch, setRollSearch] = useState("");

  // Rules state
  const [rules, setRules] = useState<ExamRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [ruleCategory, setRuleCategory] = useState("All");
  const [ruleSearch, setRuleSearch] = useState("");

  // Contact & Inquiries state
  const [cName, setCName] = useState("");
  const [cReg, setCReg] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cSubject, setCSubject] = useState("");
  const [cMessage, setCMessage] = useState("");
  const [cSubmitting, setCSubmitting] = useState(false);
  const [cStatus, setCStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [myInquiries, setMyInquiries] = useState<Inquiry[]>([]);
  const [inqLoading, setInqLoading] = useState(false);

  useEffect(() => {
    const raw = sessionStorage.getItem("etis_student") || sessionStorage.getItem("etis_user");
    if (!raw) {
      navigate("/student-login", { replace: true });
      return;
    }
    try {
      const parsed: StudentUser = JSON.parse(raw);
      setStudent(parsed);
      setCName(parsed.full_name || "");
      setCReg(parsed.registration_no || "");
      setCEmail(parsed.email || "");
      setRollSearch(parsed.registration_no || "");
    } catch {
      navigate("/student-login", { replace: true });
    }
  }, [navigate]);

  async function loadDatesheet() {
    setDsLoading(true);
    try {
      const res = await fetch(apiUrl("/api/datesheet/latest"));
      if (res.ok) {
        const json = await res.json();
        if (json.available && json.datesheet) {
          setDsData(json.datesheet);
          setDsUpdatedAt(json.updated_at);
        } else {
          setDsData(null);
          setDsUpdatedAt(null);
        }
      }
    } catch {
      setDsData(null);
    } finally {
      setDsLoading(false);
    }
  }

  async function loadHallsAndDates() {
    try {
      // Load halls, explicitly published seating dates, and scheduled dates as fallback.
      const [hallsRes, publishedRes, dutiesRes] = await Promise.all([
        fetch(apiUrl("/api/halls")),
        fetch(apiUrl("/api/halls/published")),
        fetch(apiUrl(`/api/halls/duties?date=${encodeURIComponent(selectedDate)}`)),
      ]);
      if (hallsRes.ok) {
        const list: Hall[] = await hallsRes.json();
        setHalls(list);
        if (list.length > 0 && selectedHallId === null) {
          setSelectedHallId(list[0].id);
        }
      }
      let pubDates: string[] = [];
      if (publishedRes.ok) {
        const p = await publishedRes.json();
        if (Array.isArray(p.dates)) pubDates = p.dates;
      }
      if (pubDates.length > 0) {
        setScheduledDates(pubDates);
        if (!pubDates.includes(selectedDate)) {
          setSelectedDate(pubDates[0]);
        }
      } else if (dutiesRes.ok) {
        const d = await dutiesRes.json();
        if (Array.isArray(d.scheduled_dates)) {
          setScheduledDates(d.scheduled_dates);
        }
      }
    } catch {
      // Keep quiet on offline
    }
  }

  async function loadSeating(hallId: number, dateStr: string) {
    setSeatingLoading(true);
    try {
      const res = await fetch(
        apiUrl(`/api/halls/${hallId}/seating?date=${encodeURIComponent(dateStr)}`)
      );
      if (res.ok) {
        setSeating(await res.json());
      } else {
        setSeating(null);
      }
    } catch {
      setSeating(null);
    } finally {
      setSeatingLoading(false);
    }
  }

  async function loadRules() {
    setRulesLoading(true);
    try {
      const res = await fetch(apiUrl("/api/rules"));
      if (res.ok) {
        const json = await res.json();
        const activeOnly = (Array.isArray(json.rules) ? json.rules : []).filter(
          (r: ExamRule) => r.is_active !== false
        );
        setRules(activeOnly);
      }
    } catch {
      setRules([]);
    } finally {
      setRulesLoading(false);
    }
  }

  async function loadInquiries(userEmail?: string) {
    const targetEmail = (userEmail ?? student?.email ?? "").trim();
    if (!targetEmail) return;
    setInqLoading(true);
    try {
      const res = await fetch(
        apiUrl(`/api/contact/messages?email=${encodeURIComponent(targetEmail)}`)
      );
      if (res.ok) {
        const json = await res.json();
        setMyInquiries(Array.isArray(json.messages) ? json.messages : []);
      }
    } catch {
      setMyInquiries([]);
    } finally {
      setInqLoading(false);
    }
  }

  useEffect(() => {
    if (!student) return;
    loadDatesheet();
    loadHallsAndDates();
    loadRules();
    loadInquiries(student.email);
  }, [student]);

  useEffect(() => {
    if (selectedHallId !== null) {
      loadSeating(selectedHallId, selectedDate);
    }
  }, [selectedHallId, selectedDate]);

  const filteredExams = useMemo(() => {
    if (!dsData?.datesheet) return [];
    if (dsSemester === "all") return dsData.datesheet;
    return dsData.datesheet.filter((e) => String(e.semester) === dsSemester);
  }, [dsData, dsSemester]);

  // Visible semester columns for the official combined timetable grid
  const visibleSemesters = useMemo(() => {
    if (!dsData?.semesters) return [];
    if (dsSemester === "all") return dsData.semesters;
    return dsData.semesters.filter((s) => String(s) === dsSemester);
  }, [dsData, dsSemester]);

  // Use the exact calendar grid saved by faculty, or rebuild it cleanly if missing
  const gridRows = useMemo<CalendarRow[]>(() => {
    if (!dsData) return [];
    if (Array.isArray(dsData.calendar) && dsData.calendar.length > 0) {
      return dsData.calendar;
    }
    const byDate = new Map<string, CalendarRow>();
    for (const exam of dsData.datesheet ?? []) {
      if (!byDate.has(exam.exam_date)) {
        byDate.set(exam.exam_date, {
          date: exam.exam_date,
          day: exam.day,
          exams: {},
        });
      }
      byDate.get(exam.exam_date)!.exams[String(exam.semester)] = exam;
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [dsData]);

  const ruleCategories = useMemo(() => {
    const set = new Set(rules.map((r) => r.category));
    return ["All", ...Array.from(set)];
  }, [rules]);

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    return rules.filter((r) => {
      const okCat = ruleCategory === "All" || r.category === ruleCategory;
      const okQ =
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [rules, ruleCategory, ruleSearch]);

  function downloadCsv() {
    if (!filteredExams.length || !dsData) return;
    const headers = [
      "Date",
      "Day",
      "Semester",
      "Course Code",
      "Subject",
      "Credit Hours",
      "Start Time",
      "End Time",
      "Duration (min)",
    ];
    const rows = filteredExams.map((e) => [
      e.exam_date,
      e.day,
      `Semester ${e.semester}`,
      e.course_code,
      `"${e.subject.replace(/"/g, '""')}"`,
      `"${e.credit_hours.replace(/"/g, '""')}"`,
      e.start_time,
      e.end_time,
      String(e.duration_minutes),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ETIS_DateSheet_${dsData.exam_type.replace(/\s+/g, "_")}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function submitInquiry(e: FormEvent) {
    e.preventDefault();
    setCStatus(null);
    if (!cName.trim() || !cEmail.trim() || !cMessage.trim()) {
      setCStatus({ type: "error", text: "Please fill in your name, email, and message." });
      return;
    }
    setCSubmitting(true);
    try {
      const res = await fetch(apiUrl("/api/contact/message"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cName.trim(),
          registration_no: cReg.trim(),
          email: cEmail.trim(),
          subject: cSubject.trim() || "Student Exam Query",
          message: cMessage.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setCStatus({
          type: "success",
          text: json.message || "Your inquiry has been sent to the Examination Cell.",
        });
        setCSubject("");
        setCMessage("");
        await loadInquiries(cEmail.trim());
      } else {
        setCStatus({
          type: "error",
          text: json.message || "Could not send your inquiry. Please try again.",
        });
      }
    } catch {
      setCStatus({
        type: "error",
        text: "Unable to connect to the backend server.",
      });
    } finally {
      setCSubmitting(false);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem("etis_student");
    navigate("/student-login");
  }

  const normalizedRollQuery = rollSearch.trim().toLowerCase();

  if (!student) return null;

  return (
    <div className="st-shell">
      <aside className="st-sidebar">
        <div>
          <div className="st-brand">
            <h1>ETIS</h1>
            <p>
              Student Portal
              <br />
              Foundation University Islamabad
            </p>
            <div className="st-badge-readonly">
              <Eye size={12} />
              <span>View Only</span>
            </div>
          </div>

          <nav className="st-nav" aria-label="Student Portal Navigation">
            <button
              type="button"
              className={`st-nav-btn ${activeTab === "datesheet" ? "active" : ""}`}
              onClick={() => setActiveTab("datesheet")}
            >
              <CalendarDays size={18} />
              <span>Date Sheet</span>
            </button>
            <button
              type="button"
              className={`st-nav-btn ${activeTab === "seating" ? "active" : ""}`}
              onClick={() => setActiveTab("seating")}
            >
              <DoorOpen size={18} />
              <span>Seating Plan</span>
            </button>
            <button
              type="button"
              className={`st-nav-btn ${activeTab === "rules" ? "active" : ""}`}
              onClick={() => setActiveTab("rules")}
            >
              <ShieldCheck size={18} />
              <span>Exam Rules</span>
            </button>
            <button
              type="button"
              className={`st-nav-btn ${activeTab === "contact" ? "active" : ""}`}
              onClick={() => setActiveTab("contact")}
            >
              <Mail size={18} />
              <span>Contact &amp; Inquiries</span>
            </button>
          </nav>
        </div>

        <div className="st-sidebar-footer">
          <div className="st-user-card">
            <strong>{student.full_name}</strong>
            <span>{student.registration_no || "Student"}</span>
            <span>{student.email}</span>
          </div>
          <button type="button" className="st-logout-btn" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="st-main">
        <div className="st-topbar">
          <span>
            <GraduationCap size={15} style={{ verticalAlign: "middle", marginRight: 6 }} />
            ETIS Student Portal · Published by Examination Cell
          </span>
          <span className="st-status-pill">Read-Only Student Access</span>
        </div>

        {/* ─────────── TAB 1: DATE SHEET ─────────── */}
        {activeTab === "datesheet" && (
          <section>
            <div className="st-hero">
              <div>
                <p className="st-eyebrow">PUBLISHED EXAMINATION SCHEDULE</p>
                <h2>{dsData ? dsData.exam_type : "Date Sheet"}</h2>
                <p>
                  {dsData
                    ? `View and download the latest date sheet generated by the faculty Examination Cell.`
                    : "The faculty Examination Cell has not published a date sheet yet."}
                </p>
              </div>
              <div className="st-hero-actions">
                <button type="button" className="st-btn-secondary" onClick={loadDatesheet}>
                  <RefreshCw size={15} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  className="st-btn-secondary"
                  onClick={() => window.print()}
                  disabled={!filteredExams.length}
                >
                  <Printer size={15} />
                  <span>Print / PDF</span>
                </button>
                <button
                  type="button"
                  className="st-btn-primary"
                  onClick={downloadCsv}
                  disabled={!filteredExams.length}
                >
                  <Download size={15} />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {dsLoading ? (
              <div className="st-card st-empty">
                <p>Loading published date sheet...</p>
              </div>
            ) : !dsData ? (
              <div className="st-card st-empty">
                <CalendarDays size={36} />
                <h3>No Date Sheet Published Yet</h3>
                <p>
                  Once the faculty generates a date sheet on the Datesheet page, it will
                  automatically appear here for viewing and download.
                </p>
              </div>
            ) : (
              <>
                <div className="st-meta-grid">
                  <div className="st-meta-box">
                    <small>Exam Period</small>
                    <strong style={{ fontSize: 15 }}>
                      {formatDate(dsData.start_date)} – {formatDate(dsData.end_date)}
                    </strong>
                  </div>
                  <div className="st-meta-box">
                    <small>Total Exam Days</small>
                    <strong>{dsData.total_exam_days}</strong>
                  </div>
                  <div className="st-meta-box">
                    <small>Total Papers</small>
                    <strong>{dsData.total_papers}</strong>
                  </div>
                  <div className="st-meta-box">
                    <small>Duration</small>
                    <strong>{dsData.duration_minutes} min</strong>
                  </div>
                </div>

                <div className="st-card">
                  <div className="st-card-head">
                    <h3>Examination Timetable</h3>
                    <span>
                      {dsUpdatedAt ? `Updated: ${dsUpdatedAt}` : "Latest published version"}
                    </span>
                  </div>

                  <div className="st-controls">
                    <label htmlFor="st-sem-filter" style={{ fontSize: 13, fontWeight: 600 }}>
                      Filter by Semester:
                    </label>
                    <select
                      id="st-sem-filter"
                      className="st-select"
                      value={dsSemester}
                      onChange={(e) => setDsSemester(e.target.value)}
                    >
                      <option value="all">All Semesters</option>
                      {dsData.semesters.map((s) => (
                        <option key={s} value={String(s)}>
                          Semester {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Official Combined Timetable Grid — matches Faculty Datesheet page 1:1 */}
                  <div className="datesheet-grid-wrap">
                    <table className="official-grid combined-grid">
                      <thead>
                        <tr>
                          <th>Date / Day</th>
                          {visibleSemesters.map((semester) => (
                            <th key={semester}>Semester {semester}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {gridRows.map((row) => (
                          <tr key={row.date}>
                            <th>
                              <strong>{formatDate(row.date)}</strong>
                              <small>{row.day}</small>
                            </th>
                            {visibleSemesters.map((semester) => {
                              const exam = row.exams[String(semester)] ?? null;
                              const cellRepeaters = exam?.repeaters ?? [];
                              const totalCellRepeaters = cellRepeaters.reduce(
                                (sum, r) => sum + r.student_count,
                                0
                              );
                              return (
                                <td
                                  key={`${row.date}-${semester}`}
                                  className={exam ? "exam-cell" : "empty-exam-cell"}
                                >
                                  {exam ? (
                                    <div className="calendar-exam">
                                      <strong>{exam.course_code}</strong>
                                      <span>{exam.subject}</span>
                                      <small>
                                        {exam.start_time} – {exam.end_time}
                                      </small>
                                      <small>{exam.credit_hours} credits</small>
                                      {totalCellRepeaters > 0 && (
                                        <div
                                          className="exam-repeater-badge"
                                          title={cellRepeaters
                                            .map(
                                              (r) =>
                                                `${r.batch_label}: ${r.student_count}${
                                                  r.roll_numbers ? ` (${r.roll_numbers})` : ""
                                                }`
                                            )
                                            .join("; ")}
                                        >
                                          <span>
                                            + {totalCellRepeaters} Repeater
                                            {totalCellRepeaters > 1 ? "s" : ""} (
                                            {cellRepeaters.map((r) => r.batch_label).join(", ")})
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="no-exam-label">—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ─────────── TAB 2: SEATING ARRANGEMENT ─────────── */}
        {activeTab === "seating" && (
          <section>
            <div className="st-hero">
              <div>
                <p className="st-eyebrow">HALL &amp; SEATING PLAN</p>
                <h2>Seating Arrangement</h2>
                <p>
                  Select the exam date and hall to view the seating arrangement uploaded by
                  faculty. Search your roll number to highlight your seat.
                </p>
              </div>
              <div className="st-hero-actions">
                <button
                  type="button"
                  className="st-btn-secondary"
                  onClick={() => window.print()}
                  disabled={!seating}
                >
                  <Printer size={15} />
                  <span>Print</span>
                </button>
              </div>
            </div>

            <div className="st-card">
              <div className="st-controls">
                <div>
                  <label htmlFor="st-date" style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Exam Date
                  </label>
                  <input
                    id="st-date"
                    type="date"
                    className="st-input"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="st-hall" style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Examination Hall
                  </label>
                  <select
                    id="st-hall"
                    className="st-select"
                    value={selectedHallId ?? ""}
                    onChange={(e) => setSelectedHallId(Number(e.target.value))}
                  >
                    {halls.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.building}) · Cap {h.capacity}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ flex: "1 1 220px" }}>
                  <label htmlFor="st-roll" style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Find Your Seat (Roll No.)
                  </label>
                  <input
                    id="st-roll"
                    type="text"
                    className="st-input"
                    style={{ width: "100%" }}
                    placeholder="e.g. F23-BSSE-011 or 011"
                    value={rollSearch}
                    onChange={(e) => setRollSearch(e.target.value)}
                  />
                </div>
              </div>

              {scheduledDates.length > 0 && (
                <div className="st-controls" style={{ marginBottom: 6 }}>
                  <span style={{ fontSize: 12, color: "#6a645a" }}>Uploaded dates:</span>
                  <div className="st-tabs">
                    {scheduledDates.slice(0, 8).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`st-tab ${selectedDate === d ? "active" : ""}`}
                        onClick={() => setSelectedDate(d)}
                      >
                        {formatDate(d)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="st-card">
              {seatingLoading ? (
                <div className="st-empty">
                  <p>Loading seating plan...</p>
                </div>
              ) : !seating || seating.rows.length === 0 ? (
                <div className="st-empty">
                  <DoorOpen size={36} />
                  <h3>No Seating Plan Found</h3>
                  <p>Choose another date or hall to view uploaded seating arrangements.</p>
                </div>
              ) : (
                <>
                  <div className="st-card-head">
                    <h3>
                      {seating.hall.name} — {seating.exam_name || "Examination"}
                      {seating.exam_subject ? ` · ${seating.exam_subject}` : ""}
                    </h3>
                    <span>
                      {seating.students} seated · Capacity {seating.hall.capacity}
                    </span>
                  </div>

                  <div className="st-seat-grid">
                    {seating.rows.map((row, rIdx) => (
                      <div key={rIdx} className="st-seat-row">
                        <span className="st-row-label">Row {rIdx + 1}</span>
                        {row.map((seat, cIdx) => {
                          if (!seat) {
                            return (
                              <div key={cIdx} className="st-seat empty">
                                Empty
                              </div>
                            );
                          }
                          const isMatch =
                            normalizedRollQuery.length >= 2 &&
                            seat.roll.toLowerCase().includes(normalizedRollQuery);
                          return (
                            <div
                              key={cIdx}
                              className={`st-seat ${isMatch ? "match" : ""}`}
                            >
                              <strong>{seat.roll}</strong>
                              <span>{seat.section}</span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>

                  {seating.invigilators.length > 0 && (
                    <div style={{ marginTop: 18 }}>
                      <strong style={{ fontSize: 13, color: "#174b3d" }}>
                        Assigned Invigilators:
                      </strong>
                      <div className="st-inv-list">
                        {seating.invigilators.map((inv) => (
                          <span key={inv.id} className="st-inv-chip">
                            {inv.name} ({inv.designation || "Faculty"})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* ─────────── TAB 3: EXAM RULES ─────────── */}
        {activeTab === "rules" && (
          <section>
            <div className="st-hero">
              <div>
                <p className="st-eyebrow">REGULATIONS &amp; CONDUCT</p>
                <h2>Examination Rules</h2>
                <p>
                  Read-only list of active examination rules and regulations published by the
                  Examination Cell.
                </p>
              </div>
              <div className="st-hero-actions">
                <button type="button" className="st-btn-secondary" onClick={loadRules}>
                  <RefreshCw size={15} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="st-card">
              <div className="st-controls" style={{ marginBottom: 0 }}>
                <div style={{ position: "relative", flex: "1 1 240px" }}>
                  <Search
                    size={16}
                    style={{ position: "absolute", left: 11, top: 12, color: "#777" }}
                  />
                  <input
                    type="text"
                    className="st-input"
                    style={{ width: "100%", paddingLeft: 34 }}
                    placeholder="Search rules by code, title, or keyword..."
                    value={ruleSearch}
                    onChange={(e) => setRuleSearch(e.target.value)}
                  />
                </div>
                <div className="st-tabs">
                  {ruleCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`st-tab ${ruleCategory === cat ? "active" : ""}`}
                      onClick={() => setRuleCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {rulesLoading ? (
              <div className="st-card st-empty">
                <p>Loading examination rules...</p>
              </div>
            ) : filteredRules.length === 0 ? (
              <div className="st-card st-empty">
                <ShieldCheck size={36} />
                <h3>No Rules Found</h3>
                <p>Try clearing your search or selecting another category.</p>
              </div>
            ) : (
              <div className="st-rules-grid">
                {filteredRules.map((rule) => (
                  <article key={rule.id} className="st-rule-card">
                    <div className="st-rule-top">
                      <span className="st-rule-code">{rule.code}</span>
                      <span className={`st-sev ${rule.severity}`}>{rule.severity}</span>
                    </div>
                    <h4>{rule.title}</h4>
                    <p>{rule.description}</p>
                    <div className="st-rule-meta">
                      <span>{rule.category}</span>
                      <span>Applies to: {rule.applies_to}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ─────────── TAB 4: CONTACT & MY INQUIRIES ─────────── */}
        {activeTab === "contact" && (
          <section>
            <div className="st-hero">
              <div>
                <p className="st-eyebrow">EXAM CELL HELPDESK</p>
                <h2>Contact &amp; My Inquiries</h2>
                <p>
                  Have a date sheet clash, seating issue, or rule question? Send a direct
                  inquiry to the Examination Cell and track your submitted issues below.
                </p>
              </div>
              <div className="st-hero-actions">
                <button
                  type="button"
                  className="st-btn-secondary"
                  onClick={() => loadInquiries()}
                >
                  <RefreshCw size={15} />
                  <span>Refresh Issues</span>
                </button>
              </div>
            </div>

            <div className="st-contact-grid">
              <div className="st-card">
                <div className="st-card-head">
                  <h3>Send a Direct Inquiry</h3>
                  <span>Sent straight to Exam Cell</span>
                </div>

                <form onSubmit={submitInquiry}>
                  <div className="st-form-row">
                    <div className="st-field">
                      <label htmlFor="st-c-name">Full Name</label>
                      <input
                        id="st-c-name"
                        type="text"
                        className="st-input"
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="st-field">
                      <label htmlFor="st-c-reg">Registration / Roll No.</label>
                      <input
                        id="st-c-reg"
                        type="text"
                        className="st-input"
                        value={cReg}
                        onChange={(e) => setCReg(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="st-form-row">
                    <div className="st-field">
                      <label htmlFor="st-c-email">Email</label>
                      <input
                        id="st-c-email"
                        type="email"
                        className="st-input"
                        value={cEmail}
                        onChange={(e) => setCEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="st-field">
                      <label htmlFor="st-c-subject">Subject</label>
                      <input
                        id="st-c-subject"
                        type="text"
                        className="st-input"
                        placeholder="e.g. Seating clash / Missing paper"
                        value={cSubject}
                        onChange={(e) => setCSubject(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="st-field">
                    <label htmlFor="st-c-msg">Describe Your Issue</label>
                    <textarea
                      id="st-c-msg"
                      className="st-textarea"
                      placeholder="Write your query or issue for the Examination Cell..."
                      value={cMessage}
                      onChange={(e) => setCMessage(e.target.value)}
                      required
                    />
                  </div>

                  {cStatus && (
                    <div className={`st-alert ${cStatus.type}`}>
                      {cStatus.type === "success" && <CheckCircle2 size={16} />}
                      <span>{cStatus.text}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="st-btn-primary dark"
                    disabled={cSubmitting}
                  >
                    <Send size={15} />
                    <span>{cSubmitting ? "Sending..." : "Send Inquiry"}</span>
                  </button>
                </form>
              </div>

              <div className="st-card">
                <div className="st-card-head">
                  <h3>My Submitted Inquiries</h3>
                  <span>{myInquiries.length} submitted</span>
                </div>

                {inqLoading ? (
                  <div className="st-empty">
                    <p>Loading your inquiries...</p>
                  </div>
                ) : myInquiries.length === 0 ? (
                  <div className="st-empty">
                    <Mail size={32} />
                    <h3>No Inquiries Yet</h3>
                    <p>
                      Any issue you send from this page will appear here so you can check it
                      anytime.
                    </p>
                  </div>
                ) : (
                  <div>
                    {myInquiries.map((item) => {
                      const isResolved = item.status === "Resolved";
                      return (
                        <div key={item.id} className="st-inquiry-item">
                          <div className="st-inquiry-head">
                            <strong>{item.subject}</strong>
                            <span
                              style={{
                                padding: "3px 9px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                background: isResolved ? "#e1f2ea" : "#fdf3dc",
                                color: isResolved ? "#174b3d" : "#8a6200",
                              }}
                            >
                              {isResolved ? "Resolved" : "Pending"}
                            </span>
                          </div>
                          <p>{item.message}</p>
                          <div style={{ fontSize: "11px", color: "#80796e", marginTop: "6px" }}>
                            Submitted: {item.created_at}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
