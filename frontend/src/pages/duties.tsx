// FRONTEND DUTIES: Invigilation Duty Roster & Faculty Load Management page connected to /api/halls/duties.
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Sidebar from "./sidebar";
import "../duties.css";

const API = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://127.0.0.1:8000";

interface Invigilator {
  id: number;
  name: string;
  department: string;
  designation: string;
  total_duties?: number;
  assigned_hall_id?: number | null;
  assigned_hall_name?: string | null;
}

interface HallDuty {
  id: number;
  name: string;
  building: string;
  kind: "lecture" | "section";
  capacity: number;
  students: number;
  required: number;
  invigilators: Invigilator[];
  exam_name: string;
  exam_subject: string;
}

interface DutiesResponse {
  date: string;
  halls: HallDuty[];
  invigilators: Invigilator[];
  scheduled_dates: string[];
}

const DESIGNATIONS = [
  "All",
  "Assistant Professor",
  "Lecturer",
  "Lab Instructor",
];

const EMPTY_FACULTY_FORM = {
  name: "",
  department: "",
  designation: "Lecturer",
};

const EMPTY_ROOM_FORM = {
  name: "",
  building: "",
  kind: "section" as "lecture" | "section",
  capacity: 40,
};

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function DutiesPage() {
  const [date, setDate] = useState<string>(todayIso);
  const [tab, setTab] = useState<"roster" | "faculty">("roster");
  const [roster, setRoster] = useState<DutiesResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Per-hall pending selection for "+ Assign"
  const [selectedInvByHall, setSelectedInvByHall] = useState<Record<number, string>>({});

  // Custom Auto-Assign options: decide how many rooms & optional teachers per room
  const [roomCountInput, setRoomCountInput] = useState<string>("");
  const [teachersPerRoomInput, setTeachersPerRoomInput] = useState<string>("");

  // Faculty directory filters
  const [search, setSearch] = useState("");
  const [designationFilter, setDesignationFilter] = useState("All");

  // Add/Edit Faculty modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingInv, setEditingInv] = useState<Invigilator | null>(null);
  const [form, setForm] = useState(EMPTY_FACULTY_FORM);
  const [saving, setSaving] = useState(false);

  // Add Room / Hall modal (calls POST /api/halls so it syncs with the Halls page too)
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM_FORM);
  const [savingRoom, setSavingRoom] = useState(false);

  const loadDuties = useCallback(async (targetDate: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/halls/duties?date=${encodeURIComponent(targetDate)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Failed to load duties (${res.status})`);
      }
      const data: DutiesResponse = await res.json();
      setRoster(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Ensure the FastAPI backend is running on port 8000.`
          : "Could not load duty roster."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDuties(date);
  }, [date, loadDuties]);

  const halls = useMemo(() => roster?.halls ?? [], [roster]);
  const invigilators = useMemo(() => roster?.invigilators ?? [], [roster]);

  // Faculty not yet assigned to any hall on the selected date
  const availableInvigilators = useMemo(
    () => invigilators.filter((inv) => inv.assigned_hall_id == null),
    [invigilators]
  );

  const stats = useMemo(() => {
    const activeHalls = halls.filter((h) => h.students > 0).length;
    const totalRequired = halls.reduce((acc, h) => acc + h.required, 0);
    const totalAssigned = halls.reduce((acc, h) => acc + h.invigilators.length, 0);
    const shortHalls = halls.filter((h) => h.required > 0 && h.invigilators.length < h.required).length;
    return {
      activeHalls,
      totalHalls: halls.length,
      totalRequired,
      totalAssigned,
      shortHalls,
      availableCount: availableInvigilators.length,
      totalFaculty: invigilators.length,
    };
  }, [halls, availableInvigilators.length, invigilators.length]);

  const filteredFaculty = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invigilators.filter((inv) => {
      const matchDesig =
        designationFilter === "All" ||
        inv.designation.toLowerCase() === designationFilter.toLowerCase();
      const matchSearch =
        !q ||
        inv.name.toLowerCase().includes(q) ||
        inv.department.toLowerCase().includes(q) ||
        inv.designation.toLowerCase().includes(q);
      return matchDesig && matchSearch;
    });
  }, [invigilators, search, designationFilter]);

  async function updateHallInvigilators(hallId: number, nextIds: number[], successMsg?: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${API}/api/halls/${hallId}/invigilators?date=${encodeURIComponent(date)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invigilator_ids: nextIds }),
        }
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Could not update invigilators (${res.status})`);
      }
      if (successMsg) setNotice(successMsg);
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update duty assignment.");
    } finally {
      setBusy(false);
    }
  }

  function handleAssign(hall: HallDuty) {
    const chosenId = Number(selectedInvByHall[hall.id]);
    if (!chosenId) return;
    const nextIds = [...hall.invigilators.map((i) => i.id), chosenId];
    setSelectedInvByHall((prev) => ({ ...prev, [hall.id]: "" }));
    const invName = invigilators.find((i) => i.id === chosenId)?.name ?? "Invigilator";
    updateHallInvigilators(hall.id, nextIds, `Assigned ${invName} to ${hall.name}.`);
  }

  function handleUnassign(hall: HallDuty, invId: number) {
    const nextIds = hall.invigilators.filter((i) => i.id !== invId).map((i) => i.id);
    updateHallInvigilators(hall.id, nextIds);
  }

  async function handleAutoAssign() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const parsedRooms = roomCountInput.trim() ? Number(roomCountInput) : null;
      const parsedTeachers = teachersPerRoomInput.trim() ? Number(teachersPerRoomInput) : null;

      if (parsedRooms !== null && (Number.isNaN(parsedRooms) || parsedRooms < 1)) {
        throw new Error("Please enter at least 1 room for auto-assign.");
      }
      if (parsedTeachers !== null && (Number.isNaN(parsedTeachers) || parsedTeachers < 1)) {
        throw new Error("Teachers per room must be at least 1.");
      }

      const payload: { date: string; room_count?: number; teachers_per_room?: number } = { date };
      if (parsedRooms !== null) payload.room_count = parsedRooms;
      if (parsedTeachers !== null) payload.teachers_per_room = parsedTeachers;

      const res = await fetch(`${API}/api/halls/duties/auto-assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Auto-assign failed (${res.status})`);
      }
      const data = await res.json().catch(() => ({}));
      const roomText = data.rooms_assigned != null ? `${data.rooms_assigned} room(s)` : "all active rooms";
      const teacherText =
        data.teachers_assigned != null ? `${data.teachers_assigned} teacher(s)` : "balanced faculty";
      setNotice(
        `Auto-assigned ${teacherText} across ${roomText} for ${date}` +
          (parsedTeachers ? ` (${parsedTeachers}/room).` : " (1:30 ratio).")
      );
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auto-assign failed.");
    } finally {
      setBusy(false);
    }
  }

  function openAddModal() {
    setEditingInv(null);
    setForm(EMPTY_FACULTY_FORM);
    setModalOpen(true);
  }

  function openEditModal(inv: Invigilator) {
    setEditingInv(inv);
    setForm({
      name: inv.name,
      department: inv.department,
      designation: inv.designation || "Lecturer",
    });
    setModalOpen(true);
  }

  async function handleSaveFaculty(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const url = editingInv
        ? `${API}/api/halls/invigilators/${editingInv.id}`
        : `${API}/api/halls/invigilators`;
      const res = await fetch(url, {
        method: editingInv ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          department: form.department.trim(),
          designation: form.designation.trim(),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Could not save faculty (${res.status})`);
      }
      setModalOpen(false);
      setNotice(
        editingInv
          ? `Updated ${form.name.trim()}.`
          : `Added ${form.name.trim()} to faculty roster.`
      );
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save faculty member.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveRoom(e: FormEvent) {
    e.preventDefault();
    const roomName = roomForm.name.trim();
    if (!roomName) return;
    setSavingRoom(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API}/api/halls`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roomName,
          building: roomForm.building.trim(),
          kind: roomForm.kind,
          capacity: Math.max(1, Number(roomForm.capacity) || 40),
          date,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Could not add room (${res.status})`);
      }
      setRoomModalOpen(false);
      setRoomForm(EMPTY_ROOM_FORM);
      setNotice(`Added room "${roomName}" to the examination halls and duty roster.`);
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add room.");
    } finally {
      setSavingRoom(false);
    }
  }

  async function handleDeleteRoom(hall: HallDuty) {
    if (!window.confirm(`Delete "${hall.name}"? This will remove it from Halls and Duties.`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${API}/api/halls/${hall.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail ?? `Failed to delete ${hall.name}`);
      }
      setNotice(`Deleted "${hall.name}" from examination halls and duty roster.`);
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete room.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteFaculty(inv: Invigilator) {
    if (!window.confirm(`Remove ${inv.name} from active invigilators?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/halls/invigilators/${inv.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`Failed to remove ${inv.name}`);
      setNotice(`Removed ${inv.name} from active invigilators.`);
      await loadDuties(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove faculty member.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content">
        <div className="top-bar">
          <span>Phase 1 · Invigilation &amp; Duty Allocation</span>
          <span className="api-status">1:30 Ratio · Conflict-Free</span>
        </div>

        <div className="dt-page">
          {/* Hero */}
          <section className="dt-hero">
            <div>
              <p className="dt-eyebrow">DEPARTMENT OF SOFTWARE ENGINEERING · EXAM CELL</p>
              <h2>Invigilation Duties</h2>
              <p>
                Assign and balance exam hall duties across faculty members for each exam day.
                The system enforces the 1:30 invigilator-to-student ratio and prevents double-booking.
              </p>
            </div>

            <div className="dt-hero-actions" style={{ flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <button
                type="button"
                className="dt-btn subtle"
                onClick={() => window.print()}
              >
                <Printer size={16} />
                <span>Print Duty Sheet</span>
              </button>
              <button
                type="button"
                className="dt-btn"
                onClick={() => {
                  setRoomForm(EMPTY_ROOM_FORM);
                  setRoomModalOpen(true);
                }}
              >
                <DoorOpen size={16} />
                <span>Add Room</span>
              </button>
              <button
                type="button"
                className="dt-btn"
                onClick={openAddModal}
              >
                <UserPlus size={16} />
                <span>Add Faculty</span>
              </button>

              {/* Custom room count & teachers-per-room controls for Auto-Assign */}
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "rgba(255, 255, 255, 0.14)",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  padding: "4px 8px",
                  borderRadius: "10px",
                }}
              >
                <label
                  htmlFor="dt-room-count"
                  style={{ fontSize: "11px", fontWeight: 600, color: "#f4f1ea" }}
                  title="Leave blank to assign all active rooms"
                >
                  Rooms
                </label>
                <input
                  id="dt-room-count"
                  type="number"
                  min={1}
                  max={Math.max(1, halls.length)}
                  placeholder="All"
                  value={roomCountInput}
                  onChange={(e) => setRoomCountInput(e.target.value)}
                  style={{
                    width: "56px",
                    padding: "5px 6px",
                    borderRadius: "6px",
                    border: "1px solid rgba(255,255,255,0.35)",
                    background: "#fbfaf6",
                    color: "#174b3d",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                />
                <label
                  htmlFor="dt-teachers-per-room"
                  style={{ fontSize: "11px", fontWeight: 600, color: "#f4f1ea" }}
                  title="Leave blank to use automatic 1:30 ratio"
                >
                  /Room
                </label>
                <input
                  id="dt-teachers-per-room"
                  type="number"
                  min={1}
                  max={10}
                  placeholder="1:30"
                  value={teachersPerRoomInput}
                  onChange={(e) => setTeachersPerRoomInput(e.target.value)}
                  style={{
                    width: "56px",
                    padding: "5px 6px",
                    borderRadius: "6px",
                    border: "1px solid rgba(255,255,255,0.35)",
                    background: "#fbfaf6",
                    color: "#174b3d",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                />
              </div>

              <button
                type="button"
                className="dt-btn primary"
                disabled={busy || loading}
                onClick={handleAutoAssign}
              >
                <Sparkles size={16} />
                <span>
                  {busy
                    ? "Assigning..."
                    : roomCountInput.trim()
                    ? `Auto-Assign (${roomCountInput} Room${Number(roomCountInput) > 1 ? "s" : ""})`
                    : "Auto-Assign Duties"}
                </span>
              </button>
            </div>
          </section>

          {/* Alerts */}
          {error && (
            <div className="dt-alert error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} aria-label="Dismiss error">
                <X size={16} />
              </button>
            </div>
          )}

          {notice && (
            <div className="dt-alert success" role="status">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                <X size={16} />
              </button>
            </div>
          )}

          {/* Summary Stats */}
          <section className="dt-stats">
            <div className="dt-stat-card">
              <span className="dt-stat-label">Active Halls ({date})</span>
              <span className="dt-stat-value">
                {stats.activeHalls} / {stats.totalHalls}
              </span>
              <span className="dt-stat-sub">Halls with seated candidates</span>
            </div>

            <div className="dt-stat-card">
              <span className="dt-stat-label">Duties Required</span>
              <span className="dt-stat-value">{stats.totalRequired}</span>
              <span className="dt-stat-sub">Based on 1:30 student ratio</span>
            </div>

            <div className="dt-stat-card">
              <span className="dt-stat-label">Assigned Today</span>
              <span className="dt-stat-value">{stats.totalAssigned}</span>
              <span className={`dt-stat-sub ${stats.shortHalls > 0 ? "warn" : "ok"}`}>
                {stats.shortHalls > 0
                  ? `${stats.shortHalls} hall(s) under-staffed`
                  : "All active halls covered"}
              </span>
            </div>

            <div className="dt-stat-card">
              <span className="dt-stat-label">Available Faculty</span>
              <span className="dt-stat-value">{stats.availableCount}</span>
              <span className="dt-stat-sub">Out of {stats.totalFaculty} active faculty</span>
            </div>
          </section>

          {/* Toolbar */}
          <div className="dt-toolbar">
            <div className="dt-tabs">
              <button
                type="button"
                className={tab === "roster" ? "active" : ""}
                onClick={() => setTab("roster")}
              >
                <ClipboardList size={15} />
                <span>Daily Duty Roster</span>
              </button>
              <button
                type="button"
                className={tab === "faculty" ? "active" : ""}
                onClick={() => setTab("faculty")}
              >
                <Users size={15} />
                <span>Faculty Directory ({invigilators.length})</span>
              </button>
            </div>

            <div className="dt-date-bar">
              <Calendar size={16} color="#686158" />
              <label htmlFor="duty-date">Exam Date</label>
              <input
                id="duty-date"
                type="date"
                className="dt-date-input"
                value={date}
                onChange={(e) => {
                  if (e.target.value) setDate(e.target.value);
                }}
              />
              {date !== todayIso() && (
                <button
                  type="button"
                  className="dt-btn subtle"
                  onClick={() => setDate(todayIso())}
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {/* Content */}
          {loading ? (
            <div className="dt-table-card" style={{ padding: 36, textAlign: "center", color: "#686158" }}>
              Loading invigilation duties for {date}...
            </div>
          ) : tab === "roster" ? (
            <section className="dt-roster-grid">
              {halls.map((hall) => {
                const isMet = hall.required > 0 && hall.invigilators.length >= hall.required;
                return (
                  <article key={hall.id} className="dt-hall-card">
                    <div className="dt-hall-head">
                      <div>
                        <h3 className="dt-hall-title">{hall.name}</h3>
                        <p className="dt-hall-sub">
                          {hall.building || "Main Campus"} ·{" "}
                          {hall.kind === "lecture" ? "Lecture Hall" : "Section Room"}
                        </p>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {hall.students === 0 ? (
                          <span className="dt-badge idle">No Exam Seated</span>
                        ) : isMet ? (
                          <span className="dt-badge ok">
                            <CheckCircle2 size={13} />
                            <span>
                              {hall.invigilators.length} / {hall.required} Covered
                            </span>
                          </span>
                        ) : (
                          <span className="dt-badge warn">
                            <AlertTriangle size={13} />
                            <span>
                              {hall.invigilators.length} / {hall.required} Needed
                            </span>
                          </span>
                        )}
                        <button
                          type="button"
                          className="dt-icon-btn danger"
                          disabled={busy}
                          onClick={() => handleDeleteRoom(hall)}
                          title={`Delete ${hall.name}`}
                          aria-label={`Delete ${hall.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="dt-hall-meta">
                      <span>
                        Students: <strong>{hall.students}</strong> / {hall.capacity}
                      </span>
                      <span>
                        Exam: <strong>{hall.exam_name || "Final Term Exam"}</strong>
                        {hall.exam_subject ? ` (${hall.exam_subject})` : ""}
                      </span>
                    </div>

                    <div>
                      <div className="dt-inv-section-label">Assigned Invigilators</div>
                      {hall.invigilators.length === 0 ? (
                        <div className="dt-empty-inv">No invigilator assigned for {date}.</div>
                      ) : (
                        <div className="dt-inv-chips">
                          {hall.invigilators.map((inv) => (
                            <div key={inv.id} className="dt-inv-chip">
                              <div className="dt-inv-chip-info">
                                <div className="dt-inv-chip-name">{inv.name}</div>
                                <div className="dt-inv-chip-meta">
                                  {inv.designation || "Faculty"}
                                  {inv.department ? ` · ${inv.department}` : ""}
                                </div>
                              </div>
                              <button
                                type="button"
                                className="dt-chip-remove"
                                disabled={busy}
                                onClick={() => handleUnassign(hall, inv.id)}
                                title={`Remove ${inv.name} from ${hall.name}`}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="dt-assign-row">
                      <select
                        className="dt-select"
                        value={selectedInvByHall[hall.id] ?? ""}
                        onChange={(e) =>
                          setSelectedInvByHall((prev) => ({
                            ...prev,
                            [hall.id]: e.target.value,
                          }))
                        }
                        disabled={busy || availableInvigilators.length === 0}
                      >
                        <option value="">
                          {availableInvigilators.length === 0
                            ? "All faculty assigned today"
                            : "+ Select available invigilator..."}
                        </option>
                        {availableInvigilators.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.name} ({inv.designation || "Faculty"} · {inv.total_duties ?? 0} duties)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="dt-btn"
                        disabled={busy || !selectedInvByHall[hall.id]}
                        onClick={() => handleAssign(hall)}
                      >
                        <Plus size={15} />
                        <span>Assign</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          ) : (
            <section>
              <div className="dt-dir-controls">
                <div className="dt-search-wrap">
                  <Search size={16} />
                  <input
                    type="text"
                    className="dt-search-input"
                    placeholder="Search faculty by name, subject, or designation..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="dt-filter-pills">
                  {DESIGNATIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`dt-pill ${designationFilter === d ? "active" : ""}`}
                      onClick={() => setDesignationFilter(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="dt-table-card">
                <div className="dt-table-scroll">
                  <table className="dt-table">
                    <thead>
                      <tr>
                        <th>Faculty Member</th>
                        <th>Designation</th>
                        <th>Courses / Department</th>
                        <th>Status ({date})</th>
                        <th>Total Duties</th>
                        <th style={{ textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFaculty.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: "center", padding: 28, color: "#686158" }}>
                            No faculty members match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredFaculty.map((inv) => (
                          <tr key={inv.id}>
                            <td>
                              <strong>{inv.name}</strong>
                            </td>
                            <td>
                              <span className="dt-badge kind">{inv.designation || "Faculty"}</span>
                            </td>
                            <td style={{ color: "#686158" }}>{inv.department || "—"}</td>
                            <td>
                              {inv.assigned_hall_name ? (
                                <span className="dt-badge ok">On Duty: {inv.assigned_hall_name}</span>
                              ) : (
                                <span className="dt-badge idle">Available</span>
                              )}
                            </td>
                            <td>
                              <strong>{inv.total_duties ?? 0}</strong>
                            </td>
                            <td>
                              <div className="dt-row-actions">
                                <button
                                  type="button"
                                  className="dt-icon-btn"
                                  onClick={() => openEditModal(inv)}
                                  title="Edit faculty"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="dt-icon-btn danger"
                                  onClick={() => handleDeleteFaculty(inv)}
                                  title="Remove faculty"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Add / Edit Faculty Modal */}
      {modalOpen && (
        <div className="dt-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="dt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dt-modal-head">
              <h3>{editingInv ? "Edit Faculty Member" : "Add Faculty Member"}</h3>
              <button
                type="button"
                className="dt-icon-btn"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveFaculty}>
              <div className="dt-field">
                <label htmlFor="fac-name">Full Name</label>
                <input
                  id="fac-name"
                  type="text"
                  required
                  placeholder="e.g., Dr. Sarah Ahmed"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>

              <div className="dt-field">
                <label htmlFor="fac-desig">Designation</label>
                <select
                  id="fac-desig"
                  value={form.designation}
                  onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                >
                  <option value="Assistant Professor">Assistant Professor</option>
                  <option value="Lecturer">Lecturer</option>
                  <option value="Lab Instructor">Lab Instructor</option>
                  <option value="Professor">Professor</option>
                  <option value="Visiting Faculty">Visiting Faculty</option>
                </select>
              </div>

              <div className="dt-field">
                <label htmlFor="fac-dept">Subjects / Department</label>
                <input
                  id="fac-dept"
                  type="text"
                  placeholder="e.g., Software Engineering, Web Technologies"
                  value={form.department}
                  onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                />
              </div>

              <div className="dt-modal-actions">
                <button
                  type="button"
                  className="dt-btn subtle"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="dt-btn primary" disabled={saving}>
                  {saving ? "Saving..." : editingInv ? "Save Changes" : "Add Faculty"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Examination Room / Hall Modal */}
      {roomModalOpen && (
        <div className="dt-modal-backdrop" onClick={() => setRoomModalOpen(false)}>
          <div className="dt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="dt-modal-head">
              <h3>Add Examination Room / Hall</h3>
              <button
                type="button"
                className="dt-icon-btn"
                onClick={() => setRoomModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveRoom}>
              <div className="dt-field">
                <label htmlFor="room-name">Room / Hall Name</label>
                <input
                  id="room-name"
                  type="text"
                  required
                  placeholder="e.g., LH-5 or Section Room D"
                  value={roomForm.name}
                  onChange={(e) => setRoomForm((r) => ({ ...r, name: e.target.value }))}
                />
              </div>

              <div className="dt-field">
                <label htmlFor="room-building">Building / Location</label>
                <input
                  id="room-building"
                  type="text"
                  placeholder="e.g., Academic Block B"
                  value={roomForm.building}
                  onChange={(e) => setRoomForm((r) => ({ ...r, building: e.target.value }))}
                />
              </div>

              <div className="dt-field">
                <label htmlFor="room-kind">Room Type</label>
                <select
                  id="room-kind"
                  value={roomForm.kind}
                  onChange={(e) =>
                    setRoomForm((r) => ({ ...r, kind: e.target.value as "lecture" | "section" }))
                  }
                >
                  <option value="lecture">Lecture Hall</option>
                  <option value="section">Section Room</option>
                </select>
              </div>

              <div className="dt-field">
                <label htmlFor="room-capacity">Seat Capacity</label>
                <input
                  id="room-capacity"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={roomForm.capacity}
                  onChange={(e) =>
                    setRoomForm((r) => ({ ...r, capacity: Number(e.target.value) || 1 }))
                  }
                />
              </div>

              <div className="dt-modal-actions">
                <button
                  type="button"
                  className="dt-btn subtle"
                  onClick={() => setRoomModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="dt-btn primary" disabled={savingRoom}>
                  {savingRoom ? "Adding..." : "Add Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
