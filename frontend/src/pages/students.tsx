// FRONTEND STUDENTS: Exam eligibility, fee/dues validation, and email notification page.
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { CheckCircle2, Mail, Plus, Search, Trash2, XCircle } from "lucide-react";
import Sidebar from "./sidebar";
import { apiUrl } from "../config/api";

interface ExamStudent {
  id: number;
  full_name: string;
  registration_no: string;
  email: string;
  semester: number;
  dues_paid: boolean;
  dues_amount: number;
  exam_allowed: boolean;
  reason: string;
  notified_at: string | null;
}

// Student inquiries sent from the Student Portal "Contact & Inquiries" box
interface StudentInquiry {
  id: number;
  name: string;
  registration_no: string;
  email: string;
  subject: string;
  message: string;
  status?: string;
  created_at: string;
}

const EMPTY_FORM = {
  full_name: "",
  registration_no: "",
  email: "",
  semester: 1,
  dues_paid: true,
  dues_amount: 0,
  exam_allowed: true,
  reason: "",
};

export default function StudentsPage() {
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [noticeBanner, setNoticeBanner] = useState<{
    email: string;
    subject: string;
    body: string;
    sent_via: string;
  } | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "allowed" | "blocked" | "unpaid">("all");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Student inquiries state (live from GET /api/contact/messages)
  const [inquiries, setInquiries] = useState<StudentInquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);

  async function loadInquiries() {
    setInquiriesLoading(true);
    try {
      const res = await fetch(apiUrl("/api/contact/messages"));
      if (res.ok) {
        const data = await res.json();
        setInquiries(Array.isArray(data.messages) ? data.messages : []);
      }
    } catch {
      // Keep UI responsive even if backend is briefly unavailable
    } finally {
      setInquiriesLoading(false);
    }
  }

  async function toggleInquiryStatus(inq: StudentInquiry) {
    const nextStatus = inq.status === "Resolved" ? "Pending" : "Resolved";
    try {
      const res = await fetch(apiUrl(`/api/contact/messages/${inq.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await loadInquiries();
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function loadStudents() {
    try {
      setLoading(true);
      setError("");
      const res = await fetch(apiUrl("/api/students"));
      if (!res.ok) throw new Error("Failed to load students.");
      setStudents(await res.json());
    } catch (err) {
      console.error(err);
      setError("Unable to load students. Make sure the FastAPI backend is running.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStudents();
    loadInquiries();
  }, []);

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch(apiUrl("/api/students"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          dues_amount: form.dues_paid ? 0 : Number(form.dues_amount) || 0,
          reason:
            form.reason.trim() ||
            (!form.dues_paid ? "Unpaid semester/exam dues" : ""),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Could not add student.");
      setForm(EMPTY_FORM);
      setShowForm(false);
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add student.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAllowed(student: ExamStudent) {
    const nextAllowed = !student.exam_allowed;
    try {
      const res = await fetch(apiUrl(`/api/students/${student.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exam_allowed: nextAllowed,
          reason: !nextAllowed && !student.reason
            ? (student.dues_paid ? "Blocked by Examination Cell" : "Dues/fees not paid")
            : student.reason,
        }),
      });
      if (!res.ok) throw new Error("Failed to update eligibility.");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function toggleDues(student: ExamStudent) {
    const nextPaid = !student.dues_paid;
    try {
      const res = await fetch(apiUrl(`/api/students/${student.id}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dues_paid: nextPaid,
          exam_allowed: nextPaid ? true : false,
          reason: nextPaid ? "" : "Dues/fees not paid",
        }),
      });
      if (!res.ok) throw new Error("Failed to update dues status.");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleNotify(student: ExamStudent) {
    try {
      setError("");
      const res = await fetch(apiUrl(`/api/students/${student.id}/notify`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custom_message: "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Notification failed.");
      setNoticeBanner({
        email: student.email,
        subject: data.subject,
        body: data.body,
        sent_via: data.sent_via,
      });
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send notification.");
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Remove this student from the exam eligibility list?")) return;
    try {
      const res = await fetch(apiUrl(`/api/students/${id}`), { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed.");
      await loadStudents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete student.");
    }
  }

  const stats = useMemo(() => {
    const total = students.length;
    const allowed = students.filter((s) => s.exam_allowed).length;
    const blocked = total - allowed;
    const unpaid = students.filter((s) => !s.dues_paid).length;
    return { total, allowed, blocked, unpaid };
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (filter === "allowed" && !s.exam_allowed) return false;
      if (filter === "blocked" && s.exam_allowed) return false;
      if (filter === "unpaid" && s.dues_paid) return false;
      if (!q) return true;
      return (
        s.full_name.toLowerCase().includes(q) ||
        s.registration_no.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
      );
    });
  }, [students, search, filter]);

  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content">
        <div className="top-bar">
          <span>ETIS · Student Exam Eligibility &amp; Fee Validation</span>
          <span className="api-status">{stats.allowed} Allowed · {stats.blocked} Blocked</span>
        </div>

        <div className="users-page">
          <div className="users-container">
            <div className="users-header">
              <div>
                <span className="dashboard-label">EXAMINATION CELL VALIDATION</span>
                <h1>Appearing Students</h1>
                <p>
                  Verify fee dues, allow or block students from appearing in exams (Yes / No), and send email notices.
                </p>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  className="refresh-button"
                  onClick={() => setShowForm((v) => !v)}
                  style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <Plus size={16} />
                  {showForm ? "Close Form" : "Add Student"}
                </button>
              </div>
            </div>

            {/* Summary Cards */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "12px",
                marginBottom: "18px",
              }}
            >
              <div style={{ background: "#fbfaf6", border: "1px solid #ddd6ca", borderRadius: "14px", padding: "14px 16px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d" }}>TOTAL APPEARING</span>
                <div style={{ fontSize: "24px", fontWeight: 700, marginTop: "4px" }}>{stats.total}</div>
              </div>
              <div style={{ background: "#eef8f2", border: "1px solid #b8dec6", borderRadius: "14px", padding: "14px 16px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d" }}>ALLOWED (YES)</span>
                <div style={{ fontSize: "24px", fontWeight: 700, color: "#174b3d", marginTop: "4px" }}>{stats.allowed}</div>
              </div>
              <div style={{ background: "#fdf1f0", border: "1px solid #f0c2be", borderRadius: "14px", padding: "14px 16px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#a12c24" }}>NOT ALLOWED (NO)</span>
                <div style={{ fontSize: "24px", fontWeight: 700, color: "#a12c24", marginTop: "4px" }}>{stats.blocked}</div>
              </div>
              <div style={{ background: "#fef8ec", border: "1px solid #ead4a6", borderRadius: "14px", padding: "14px 16px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#8b5e00" }}>UNPAID DUES</span>
                <div style={{ fontSize: "24px", fontWeight: 700, color: "#8b5e00", marginTop: "4px" }}>{stats.unpaid}</div>
              </div>
            </div>

            {/* Add Student Form */}
            {showForm && (
              <form
                onSubmit={handleAddStudent}
                style={{
                  background: "#fbfaf6",
                  border: "1px solid #ddd6ca",
                  borderRadius: "14px",
                  padding: "18px",
                  marginBottom: "18px",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "12px",
                }}
              >
                <input
                  required
                  placeholder="Student Full Name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                />
                <input
                  required
                  placeholder="Registration No. (e.g. SE-2023-045)"
                  value={form.registration_no}
                  onChange={(e) => setForm({ ...form, registration_no: e.target.value })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                />
                <input
                  required
                  type="email"
                  placeholder="Student Email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                />
                <select
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>Semester {sem}</option>
                  ))}
                </select>
                <select
                  value={form.dues_paid ? "paid" : "unpaid"}
                  onChange={(e) => {
                    const paid = e.target.value === "paid";
                    setForm({
                      ...form,
                      dues_paid: paid,
                      exam_allowed: paid ? form.exam_allowed : false,
                      reason: paid ? "" : form.reason || "Dues/fees not paid",
                    });
                  }}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                >
                  <option value="paid">Dues Status: Paid</option>
                  <option value="unpaid">Dues Status: Unpaid</option>
                </select>
                {!form.dues_paid && (
                  <input
                    type="number"
                    min={0}
                    placeholder="Pending Dues Amount (PKR)"
                    value={form.dues_amount}
                    onChange={(e) => setForm({ ...form, dues_amount: Number(e.target.value) })}
                    style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                  />
                )}
                <select
                  value={form.exam_allowed ? "yes" : "no"}
                  onChange={(e) => setForm({ ...form, exam_allowed: e.target.value === "yes" })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                >
                  <option value="yes">Exam Allowed: Yes</option>
                  <option value="no">Exam Allowed: No</option>
                </select>
                <input
                  placeholder="Reason / Remarks (e.g. Unpaid tuition fee)"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  style={{ padding: "10px 12px", borderRadius: "8px", border: "1px solid #ddd6ca" }}
                />
                <button type="submit" disabled={saving} className="refresh-button">
                  {saving ? "Saving..." : "Save Student"}
                </button>
              </form>
            )}

            {/* Email Notice Preview Banner */}
            {noticeBanner && (
              <div
                style={{
                  background: "#eef8f2",
                  border: "1px solid #b8dec6",
                  borderRadius: "12px",
                  padding: "14px 16px",
                  marginBottom: "16px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                  <strong>
                    Notification {noticeBanner.sent_via === "smtp" ? "sent via SMTP" : "logged"} for {noticeBanner.email}
                  </strong>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <a
                      href={`mailto:${encodeURIComponent(noticeBanner.email)}?subject=${encodeURIComponent(noticeBanner.subject)}&body=${encodeURIComponent(noticeBanner.body)}`}
                      className="refresh-button"
                      style={{ textDecoration: "none", fontSize: "12px", padding: "6px 10px" }}
                    >
                      Open in Email App
                    </a>
                    <button
                      onClick={() => setNoticeBanner(null)}
                      style={{ border: "none", background: "transparent", cursor: "pointer", fontWeight: 700 }}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <pre style={{ marginTop: "8px", whiteSpace: "pre-wrap", fontSize: "12px", color: "#2c2b28" }}>
                  {noticeBanner.body}
                </pre>
              </div>
            )}

            {/* Search & Filter Bar */}
            <div style={{ display: "flex", gap: "12px", marginBottom: "16px", flexWrap: "wrap" }}>
              <div style={{ position: "relative", flex: "1 1 240px" }}>
                <Search size={15} style={{ position: "absolute", left: "12px", top: "12px", color: "#7a746b" }} />
                <input
                  type="text"
                  placeholder="Search by name, registration no., or email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "10px 12px 10px 36px",
                    borderRadius: "10px",
                    border: "1px solid #ddd6ca",
                    background: "#fbfaf6",
                    fontSize: "14px",
                  }}
                />
              </div>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: "1px solid #ddd6ca",
                  background: "#fbfaf6",
                  fontSize: "14px",
                }}
              >
                <option value="all">All Students</option>
                <option value="allowed">Allowed (Yes)</option>
                <option value="blocked">Not Allowed (No)</option>
                <option value="unpaid">Unpaid Dues Only</option>
              </select>
            </div>

            {error && <div className="form-error">{error}</div>}

            {loading ? (
              <div className="users-empty">Loading appearing students...</div>
            ) : filtered.length === 0 ? (
              <div className="users-empty">
                <h3>No appearing students found</h3>
                <p>Click "Add Student" above to enter student details and validate exam eligibility.</p>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Reg No.</th>
                      <th>Student</th>
                      <th>Sem</th>
                      <th>Dues / Fees</th>
                      <th>Exam Allowed</th>
                      <th>Reason</th>
                      <th>Notify</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((s) => (
                      <tr key={s.id}>
                        <td><strong>{s.registration_no}</strong></td>
                        <td>
                          <div><strong>{s.full_name}</strong></div>
                          <div style={{ fontSize: "12px", color: "#6d675f" }}>{s.email}</div>
                        </td>
                        <td>{s.semester}</td>
                        <td>
                          <button
                            onClick={() => toggleDues(s)}
                            style={{
                              padding: "4px 10px",
                              borderRadius: "99px",
                              border: "1px solid",
                              borderColor: s.dues_paid ? "#b8dec6" : "#ead4a6",
                              background: s.dues_paid ? "#eef8f2" : "#fef8ec",
                              color: s.dues_paid ? "#174b3d" : "#8b5e00",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 600,
                            }}
                            title="Click to toggle dues status"
                          >
                            {s.dues_paid
                              ? "Paid"
                              : `Unpaid${s.dues_amount > 0 ? ` (PKR ${s.dues_amount})` : ""}`}
                          </button>
                        </td>
                        <td>
                          <button
                            onClick={() => toggleAllowed(s)}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 12px",
                              borderRadius: "99px",
                              border: "1px solid",
                              borderColor: s.exam_allowed ? "#174b3d" : "#a12c24",
                              background: s.exam_allowed ? "#174b3d" : "#a12c24",
                              color: "#fff",
                              cursor: "pointer",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                            title="Click to switch Yes / No"
                          >
                            {s.exam_allowed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                            {s.exam_allowed ? "Yes" : "No"}
                          </button>
                        </td>
                        <td style={{ fontSize: "13px", maxWidth: "200px" }}>
                          {s.reason || (s.exam_allowed ? "Cleared" : "Not eligible")}
                        </td>
                        <td>
                          <button
                            onClick={() => handleNotify(s)}
                            className="refresh-button"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "6px 10px",
                              fontSize: "12px",
                            }}
                          >
                            <Mail size={13} />
                            {s.notified_at ? "Re-notify" : "Notify"}
                          </button>
                          {s.notified_at && (
                            <div style={{ fontSize: "11px", color: "#6d675f", marginTop: "3px" }}>
                              Sent: {s.notified_at}
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            className="delete-button"
                            onClick={() => handleDelete(s.id)}
                            title="Remove student"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ─────────── STUDENT INQUIRIES (FROM STUDENT PORTAL) ─────────── */}
          <div className="users-container" style={{ marginTop: "24px" }}>
            <div className="users-header">
              <div>
                <span className="dashboard-label">STUDENT PORTAL · HELPDESK</span>
                <h2 style={{ margin: "4px 0", fontSize: "22px", color: "#174b3d" }}>
                  Student Inquiries ({inquiries.length})
                </h2>
                <p>
                  All questions and issues sent by students from the Student Portal Contact box appear here.
                </p>
              </div>
              <button className="refresh-button" onClick={loadInquiries}>
                Refresh Inquiries
              </button>
            </div>

            {inquiriesLoading ? (
              <div className="users-empty">Loading student inquiries...</div>
            ) : inquiries.length === 0 ? (
              <div className="users-empty">
                <h3>No inquiries yet</h3>
                <p>When a student submits a direct inquiry from the Student Portal, it will appear here.</p>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Reg No.</th>
                      <th>Subject</th>
                      <th>Message</th>
                      <th>Status</th>
                      <th>Submitted</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inquiries.map((inq) => {
                      const isResolved = inq.status === "Resolved";
                      return (
                        <tr key={inq.id}>
                          <td>
                            <strong>{inq.name}</strong>
                            <div style={{ fontSize: "12px", color: "#6d675f" }}>{inq.email}</div>
                          </td>
                          <td>{inq.registration_no || "—"}</td>
                          <td><strong>{inq.subject}</strong></td>
                          <td style={{ maxWidth: "280px", fontSize: "13px" }}>{inq.message}</td>
                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "4px 10px",
                                borderRadius: "999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                background: isResolved ? "#e1f2ea" : "#fdf3dc",
                                color: isResolved ? "#174b3d" : "#8a6200",
                              }}
                            >
                              {isResolved ? "Resolved" : "Pending"}
                            </span>
                          </td>
                          <td style={{ fontSize: "12px", color: "#6d675f" }}>{inq.created_at}</td>
                          <td>
                            <button
                              className="refresh-button"
                              style={{ fontSize: "12px", padding: "6px 10px" }}
                              onClick={() => toggleInquiryStatus(inq)}
                            >
                              {isResolved ? "Reopen" : "Mark Resolved"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
