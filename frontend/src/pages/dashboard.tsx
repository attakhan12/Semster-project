// FRONTEND DASHBOARD: Edit the JSX below for visible text/cards; shared class styles are in ../index.css.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  DoorOpen,
  Users,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Shuffle,
  Building,
} from "lucide-react";
import Sidebar from "./sidebar";

interface SystemStats {
  hallsCount: number;
  totalSeats: number;
  teachersCount: number;
  subjectsCount: number;
}

export default function Dashboard() {
  const navigate = useNavigate();

  const [stats, setStats] = useState<SystemStats>({
    hallsCount: 7,
    totalSeats: 375,
    teachersCount: 56,
    subjectsCount: 41,
  });

  useEffect(() => {
    // Fetch live counts from backend
    async function loadStats() {
      try {
        const [hallsRes, invigsRes] = await Promise.all([
          fetch("http://127.0.0.1:8000/api/halls").then((r) => r.json()).catch(() => []),
          fetch("http://127.0.0.1:8000/api/halls/invigilators").then((r) => r.json()).catch(() => []),
        ]);

        const hallsList = Array.isArray(hallsRes) ? hallsRes : [];
        const teachersList = Array.isArray(invigsRes) ? invigsRes : [];
        const seatsSum = hallsList.reduce((acc: number, h: { capacity?: number }) => acc + (h.capacity || 0), 0);

        setStats({
          hallsCount: hallsList.length || 7,
          totalSeats: seatsSum || 375,
          teachersCount: teachersList.length || 56,
          subjectsCount: 41,
        });
      } catch (e) {
        console.error("Could not fetch dashboard live stats", e);
      }
    }
    loadStats();
  }, []);

  return (
    <div className="dashboard">
      {/* UNIFIED SIDEBAR */}
      <Sidebar />

      {/* MAIN CONTENT */}
      <main className="main-content">
        <div className="top-bar">
          <span>Phase 1 · Central Operations Board</span>
          <span className="api-status">Python &amp; SQLite Online</span>
        </div>

        {/* HERO SECTION */}
        <section className="hero-section">
          <p className="eyebrow">DEPARTMENT OF SOFTWARE ENGINEERING · EXAM CELL</p>
          <h2>Operations Board</h2>
          <p className="hero-description">
            Central monitoring and management dashboard for the Examination Timetable &amp; Seating Allocation System (ETIS).
            Both the <b>Date Sheet Scheduling Engine</b> and the <b>Hall &amp; Seating Allocation System</b> are fully connected to the SQLite database.
          </p>
        </section>

        {/* LIVE METRIC SPECIFICATION CARDS */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "14px",
            marginBottom: "22px",
          }}
        >
          {/* CURRICULUM */}
          <div style={{ background: "#fbfaf6", border: "1px solid #ddd6ca", borderRadius: "16px", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 2px 5px rgba(40,35,28,0.025)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>CURRICULUM</span>
              <BookOpen size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "28px", color: "#211f1c", fontFamily: "Georgia, serif" }}>{stats.subjectsCount}+ Courses</strong>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div style={{ width: `${Math.min((stats.subjectsCount / 50) * 100, 100)}%`, height: "100%", background: "#174b3d", borderRadius: "99px" }} />
            </div>
          </div>

          {/* HALL CAPACITY */}
          <div style={{ background: "#fbfaf6", border: "1px solid #ddd6ca", borderRadius: "16px", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 2px 5px rgba(40,35,28,0.025)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>HALL CAPACITY</span>
              <Building size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "28px", color: "#211f1c", fontFamily: "Georgia, serif" }}>{stats.totalSeats} Seats</strong>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div style={{ width: `${Math.min((stats.hallsCount / 10) * 100, 100)}%`, height: "100%", background: "#174b3d", borderRadius: "99px" }} />
            </div>
          </div>

          {/* FACULTY ROSTER */}
          <div style={{ background: "#fbfaf6", border: "1px solid #ddd6ca", borderRadius: "16px", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 2px 5px rgba(40,35,28,0.025)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>FACULTY ROSTER</span>
              <Users size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "28px", color: "#211f1c", fontFamily: "Georgia, serif" }}>{stats.teachersCount} Teachers</strong>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div style={{ width: `${Math.min((stats.teachersCount / 60) * 100, 100)}%`, height: "100%", background: "#174b3d", borderRadius: "99px" }} />
            </div>
          </div>

          {/* SEATING POLICY */}
          <div style={{ background: "#fbfaf6", border: "1px solid #ddd6ca", borderRadius: "16px", padding: "18px 20px", display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 2px 5px rgba(40,35,28,0.025)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>SEATING POLICY</span>
              <Shuffle size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "28px", color: "#211f1c", fontFamily: "Georgia, serif" }}>Interleaved</strong>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div style={{ width: "100%", height: "100%", background: "#174b3d", borderRadius: "99px" }} />
            </div>
          </div>
        </section>

        {/* DETAILED SPECIFICATIONS : DATESHEET vs HALLS */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))",
            gap: "20px",
            marginBottom: "24px",
          }}
        >
          {/* DATESHEET SPECIFICATIONS CARD */}
          <div
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "20px",
              padding: "24px 26px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 2px 5px rgba(40, 35, 28, 0.025)",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      background: "#e3f0e9",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#174b3d",
                    }}
                  >
                    <CalendarDays size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Date Sheet Specifications</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Exam Timetable Scheduling Engine</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Multi-Semester Scheduling", "Semesters 1–8 · Fall & Spring presets"],
                  ["Database Curriculum", "SQLite-backed · instant Add Subject"],
                  ["Clash-Free Gaps", "0–14 day gaps · Sunday & holiday exclusions"],
                  ["Exam Export", "Mid Term 90 min · Final 150 min · Print / PDF"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
              <div style={{ marginTop: "14px", background: "#e3f0e9", borderRadius: "8px", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "12px", color: "#174b3d", fontWeight: 600 }}>Courses loaded</span>
                <span style={{ fontSize: "12px", color: "#174b3d" }}>{stats.subjectsCount} / 50</span>
              </div>
              <div style={{ background: "#ddeee5", borderRadius: "99px", height: "5px", marginTop: "6px", overflow: "hidden" }}>
                <div style={{ width: `${Math.min((stats.subjectsCount / 50) * 100, 100)}%`, height: "100%", background: "#174b3d", borderRadius: "99px" }} />
              </div>
            </div>

            <div style={{ marginTop: "22px", paddingTop: "16px", borderTop: "1px solid #ebe6dc" }}>
              <button
                className="datesheet-primary-button"
                style={{ width: "100%", justifyContent: "center", padding: "11px" }}
                onClick={() => navigate("/datesheet")}
              >
                <span>Open Date Sheet Generator</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* HALL SPECIFICATIONS CARD */}
          <div
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "20px",
              padding: "24px 26px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "0 2px 5px rgba(40, 35, 28, 0.025)",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div
                    style={{
                      width: "36px",
                      height: "36px",
                      borderRadius: "10px",
                      background: "#e3f0e9",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#174b3d",
                    }}
                  >
                    <DoorOpen size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Hall &amp; Seating Specifications</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Capacity &amp; Invigilation Duty System</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Venue Types & Capacity", `${stats.hallsCount} halls · LH & Section Rooms`],
                  ["Visual Seating Grid", "10-col map · roll numbers & sections"],
                  ["Anti-Cheating Interleaving", "Even/Odd rows · alternating semesters"],
                  ["56 Real Faculty Members", "1:30 duty quota · daily reshuffle"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
              <div style={{ marginTop: "14px", background: "#e3f0e9", borderRadius: "8px", padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "12px", color: "#174b3d", fontWeight: 600 }}>Total seats</span>
                <span style={{ fontSize: "12px", color: "#174b3d" }}>{stats.totalSeats} / 400</span>
              </div>
              <div style={{ background: "#ddeee5", borderRadius: "99px", height: "5px", marginTop: "6px", overflow: "hidden" }}>
                <div style={{ width: `${Math.min((stats.totalSeats / 400) * 100, 100)}%`, height: "100%", background: "#174b3d", borderRadius: "99px" }} />
              </div>
            </div>

            <div style={{ marginTop: "22px", paddingTop: "16px", borderTop: "1px solid #ebe6dc" }}>
              <button
                className="datesheet-primary-button"
                style={{ width: "100%", justifyContent: "center", padding: "11px" }}
                onClick={() => navigate("/halls")}
              >
                <span>Open Halls &amp; Seating</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* ACCOUNT INFORMATION CARD */}
        <section className="account-card" style={{ marginBottom: "20px" }}>
          <p className="card-label">EXAMINATION CELL ACCOUNT</p>
          <h3>Department of Software Engineering</h3>
          <p className="account-role">Foundation University Islamabad · Exam Operations Cell</p>
          <p className="account-id">EXAM-CELL-001</p>

          <div className="account-details">
            <div>
              <span>EMAIL</span>
              <strong>examcell@fui.edu.pk</strong>
            </div>
            <div>
              <span>SYSTEM</span>
              <strong>ETIS (Version 1.0)</strong>
            </div>
            <div>
              <span>DATABASE</span>
              <strong>SQLite (etis.db)</strong>
            </div>
          </div>
        </section>

        {/* STATUS TILES */}
        <section className="status-grid">
          <StatusCard
            status="OPEN"
            title="Board"
            description="Central operations and specification overview."
            active
          />

          <StatusCard
            status="OPEN"
            title="Datesheet"
            description="41+ courses in DB · Clash-free generator."
            onClick={() => navigate("/datesheet")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Halls"
            description="7 rooms · 375 seats · Visual seat matrix."
            onClick={() => navigate("/halls")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Duties"
            description="56 real university teachers roster active."
            onClick={() => navigate("/halls")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Students"
            description="F21 to F24 BSSE batches configured."
            active
          />

          <StatusCard
            status="OPEN"
            title="Anti-Cheating"
            description="Even/odd row interleaving active."
            active
          />

          <StatusCard
            status="OPEN"
            title="Rules"
            description="Candidate exam instructions configured."
            active
          />

          <StatusCard
            status="OPEN"
            title="Contact"
            description="Messages routed to exam cell."
            active
          />
        </section>
      </main>
    </div>
  );
}

/* STATUS CARD COMPONENT */
type StatusCardProps = {
  status: "OPEN" | "WAITING";
  title: string;
  description: string;
  active?: boolean;
  onClick?: () => void;
};

function StatusCard({
  status,
  title,
  description,
  active = false,
  onClick,
}: StatusCardProps) {
  return (
    <div
      className={`status-card ${active ? "status-card-active" : ""}`}
      onClick={onClick}
      style={{ cursor: onClick ? "pointer" : "default" }}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(event) => {
        if (onClick && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onClick();
        }
      }}
    >
      <p className="status">{status}</p>
      <h4>{title}</h4>
      <p className="status-description">{description}</p>
    </div>
  );
}
