// FRONTEND DASHBOARD: Central Operations Board for the complete ETIS platform.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  DoorOpen,
  Users,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Building,
  ClipboardList,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import Sidebar from "./sidebar";
import { apiUrl } from "../config/api";

interface SystemStats {
  online: boolean;
  hallsCount: number;
  totalSeats: number;
  teachersCount: number;
  subjectsCount: number;
  repeatersCount: number;
  totalStudents: number;
  allowedStudents: number;
  blockedStudents: number;
  unpaidStudents: number;
  totalRules: number;
  activeRules: number;
  criticalRules: number;
}

const INITIAL_STATS: SystemStats = {
  online: false,
  hallsCount: 7,
  totalSeats: 375,
  teachersCount: 56,
  subjectsCount: 41,
  repeatersCount: 0,
  totalStudents: 0,
  allowedStudents: 0,
  blockedStudents: 0,
  unpaidStudents: 0,
  totalRules: 0,
  activeRules: 0,
  criticalRules: 0,
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<SystemStats>(INITIAL_STATS);

  useEffect(() => {
    async function loadStats() {
      try {
        const [
          healthRes,
          hallsRes,
          invigsRes,
          subjectsRes,
          repeatersRes,
          studentsRes,
          rulesRes,
        ] = await Promise.all([
          fetch(apiUrl("/api/health")).then((r) => r.ok).catch(() => false),
          fetch(apiUrl("/api/halls")).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(apiUrl("/api/halls/invigilators")).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(apiUrl("/subjects")).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(apiUrl("/repeaters")).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(apiUrl("/api/students")).then((r) => (r.ok ? r.json() : [])).catch(() => []),
          fetch(apiUrl("/api/rules")).then((r) => (r.ok ? r.json() : { rules: [] })).catch(() => ({ rules: [] })),
        ]);

        const hallsList = Array.isArray(hallsRes) ? hallsRes : [];
        const teachersList = Array.isArray(invigsRes) ? invigsRes : [];
        const subjectsList = Array.isArray(subjectsRes) ? subjectsRes : [];
        const repeatersList = Array.isArray(repeatersRes) ? repeatersRes : [];
        const studentsList = Array.isArray(studentsRes) ? studentsRes : [];
        const rulesList = Array.isArray(rulesRes?.rules) ? rulesRes.rules : [];

        const seatsSum = hallsList.reduce(
          (acc: number, h: { capacity?: number }) => acc + (h.capacity || 0),
          0
        );
        const allowedCount = studentsList.filter(
          (s: { exam_allowed?: boolean }) => s.exam_allowed
        ).length;
        const unpaidCount = studentsList.filter(
          (s: { dues_paid?: boolean }) => !s.dues_paid
        ).length;
        const activeRulesCount = rulesList.filter(
          (r: { is_active?: boolean }) => r.is_active
        ).length;
        const criticalRulesCount = rulesList.filter(
          (r: { severity?: string }) =>
            r.severity === "Mandatory" || r.severity === "Strict"
        ).length;

        setStats({
          online: Boolean(healthRes),
          hallsCount: hallsList.length || 7,
          totalSeats: seatsSum || 375,
          teachersCount: teachersList.length || 56,
          subjectsCount: subjectsList.length || 41,
          repeatersCount: repeatersList.length,
          totalStudents: studentsList.length,
          allowedStudents: allowedCount,
          blockedStudents: studentsList.length - allowedCount,
          unpaidStudents: unpaidCount,
          totalRules: rulesList.length,
          activeRules: activeRulesCount,
          criticalRules: criticalRulesCount,
        });
      } catch (e) {
        console.error("Could not fetch dashboard live stats", e);
      }
    }
    loadStats();
  }, []);

  const eligibilityPct =
    stats.totalStudents > 0
      ? Math.round((stats.allowedStudents / stats.totalStudents) * 100)
      : 100;
  const activeRulesPct =
    stats.totalRules > 0
      ? Math.round((stats.activeRules / stats.totalRules) * 100)
      : 100;

  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content">
        <div className="top-bar">
          <span>Central Operations Board · Examination Cell</span>
          <span className="api-status">
            {stats.online ? "Python & SQLite Online" : "Backend Sync Pending"}
          </span>
        </div>

        {/* HERO SECTION */}
        <section className="hero-section">
          <p className="eyebrow">DEPARTMENT OF SOFTWARE ENGINEERING · EXAM CELL</p>
          <h2>Operations Board</h2>
          <p className="hero-description">
            Central monitoring and control hub for the Examination Timetable &amp; Invigilation System (ETIS).
            Manage <b>Date Sheet Scheduling</b>, <b>Hall &amp; Seating Allocation</b>, <b>Invigilation Duties</b>,{" "}
            <b>Student Exam Eligibility</b>, <b>Examination Rules</b>, and <b>Exam Cell Support</b> from one place.
          </p>
        </section>

        {/* LIVE METRIC CARDS */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: "14px",
            marginBottom: "22px",
          }}
        >
          {/* CURRICULUM */}
          <div
            onClick={() => navigate("/datesheet")}
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "16px",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxShadow: "0 2px 5px rgba(40,35,28,0.025)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>
                CURRICULUM
              </span>
              <BookOpen size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "26px", color: "#211f1c", fontFamily: "Georgia, serif" }}>
              {stats.subjectsCount} Courses
            </strong>
            <span style={{ fontSize: "12px", color: "#686158" }}>
              {stats.repeatersCount} repeater entries
            </span>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min((stats.subjectsCount / 50) * 100, 100)}%`,
                  height: "100%",
                  background: "#174b3d",
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>

          {/* HALL CAPACITY */}
          <div
            onClick={() => navigate("/halls")}
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "16px",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxShadow: "0 2px 5px rgba(40,35,28,0.025)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>
                HALL CAPACITY
              </span>
              <Building size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "26px", color: "#211f1c", fontFamily: "Georgia, serif" }}>
              {stats.totalSeats} Seats
            </strong>
            <span style={{ fontSize: "12px", color: "#686158" }}>
              Across {stats.hallsCount} exam halls
            </span>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min((stats.hallsCount / 10) * 100, 100)}%`,
                  height: "100%",
                  background: "#174b3d",
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>

          {/* FACULTY ROSTER */}
          <div
            onClick={() => navigate("/duties")}
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "16px",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxShadow: "0 2px 5px rgba(40,35,28,0.025)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>
                FACULTY ROSTER
              </span>
              <Users size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "26px", color: "#211f1c", fontFamily: "Georgia, serif" }}>
              {stats.teachersCount} Teachers
            </strong>
            <span style={{ fontSize: "12px", color: "#686158" }}>
              1:30 invigilation quota
            </span>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${Math.min((stats.teachersCount / 60) * 100, 100)}%`,
                  height: "100%",
                  background: "#174b3d",
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>

          {/* STUDENT ELIGIBILITY */}
          <div
            onClick={() => navigate("/students")}
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "16px",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxShadow: "0 2px 5px rgba(40,35,28,0.025)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>
                ELIGIBILITY
              </span>
              <UserCheck size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "26px", color: "#211f1c", fontFamily: "Georgia, serif" }}>
              {stats.allowedStudents}/{stats.totalStudents} Clear
            </strong>
            <span style={{ fontSize: "12px", color: "#686158" }}>
              {stats.unpaidStudents} unpaid · {stats.blockedStudents} blocked
            </span>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${eligibilityPct}%`,
                  height: "100%",
                  background: "#174b3d",
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>

          {/* EXAM RULES */}
          <div
            onClick={() => navigate("/rules")}
            style={{
              background: "#fbfaf6",
              border: "1px solid #ddd6ca",
              borderRadius: "16px",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              boxShadow: "0 2px 5px rgba(40,35,28,0.025)",
              cursor: "pointer",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#174b3d", letterSpacing: "1px" }}>
                EXAM RULES
              </span>
              <ShieldCheck size={18} color="#174b3d" />
            </div>
            <strong style={{ fontSize: "26px", color: "#211f1c", fontFamily: "Georgia, serif" }}>
              {stats.activeRules}/{stats.totalRules} Active
            </strong>
            <span style={{ fontSize: "12px", color: "#686158" }}>
              {stats.criticalRules} Mandatory / Strict
            </span>
            <div style={{ background: "#e3f0e9", borderRadius: "99px", height: "5px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${activeRulesPct}%`,
                  height: "100%",
                  background: "#174b3d",
                  borderRadius: "99px",
                }}
              />
            </div>
          </div>
        </section>

        {/* CORE MODULE SPECIFICATIONS */}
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
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Date Sheet Engine</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Exam Timetable Scheduling &amp; Repeaters</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Multi-Semester Scheduling", "Semesters 1–8 · Fall & Spring presets"],
                  ["Database Curriculum", `${stats.subjectsCount} courses & ${stats.repeatersCount} repeater entries`],
                  ["Clash-Free Gaps", "0–14 day gaps · Sunday & holiday exclusions"],
                  ["Exam Export", "Mid Term 90 min · Final 150 min · Print / PDF"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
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
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Halls &amp; Seating</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Venue Capacity &amp; Anti-Cheating Layout</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Venue Capacity", `${stats.hallsCount} halls · ${stats.totalSeats} total seats`],
                  ["Visual Seating Grid", "10-col map · roll numbers & sections"],
                  ["Anti-Cheating Interleaving", "Even/Odd rows · alternating semesters"],
                  ["Section Management", "F21–F24 BSSE batches & custom rooms"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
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

          {/* INVIGILATION DUTIES CARD */}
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
                    <ClipboardList size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Invigilation Duties</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Faculty Roster &amp; Auto-Assignment</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Faculty Roster", `${stats.teachersCount} university teachers synced`],
                  ["1:30 Quota Balancing", "Automatic hall-to-invigilator ratio"],
                  ["Daily Reshuffle", "Date-wise duty roster & manual overrides"],
                  ["Printable Duty Sheet", "Clean print layout for Exam Cell noticeboard"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div style={{ marginTop: "22px", paddingTop: "16px", borderTop: "1px solid #ebe6dc" }}>
              <button
                className="datesheet-primary-button"
                style={{ width: "100%", justifyContent: "center", padding: "11px" }}
                onClick={() => navigate("/duties")}
              >
                <span>Open Invigilation Duties</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          {/* STUDENTS & COMPLIANCE CARD */}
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
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "20px", color: "#211f1c" }}>Eligibility &amp; Rules</h3>
                    <span style={{ fontSize: "12px", color: "#686158" }}>Fee Clearance, Notices &amp; Exam Policies</span>
                  </div>
                </div>
                <span className="api-status">ACTIVE · SQLITE</span>
              </div>

              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  ["Student Fee & Dues Check", `${stats.allowedStudents} allowed · ${stats.unpaidStudents} unpaid dues`],
                  ["Direct Email Notices", "One-click dues/eligibility email alerts"],
                  ["Examination Rules", `${stats.activeRules} active policies (${stats.criticalRules} Mandatory/Strict)`],
                  ["Printable Compliance", "Formatted rules sheet for halls & candidates"],
                ].map(([title, detail]) => (
                  <li key={title} style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", color: "#34312c" }}>
                    <CheckCircle2 size={15} color="#174b3d" style={{ flexShrink: 0 }} />
                    <span><strong>{title}</strong> — {detail}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div
              style={{
                marginTop: "22px",
                paddingTop: "16px",
                borderTop: "1px solid #ebe6dc",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
              }}
            >
              <button
                className="datesheet-primary-button"
                style={{ justifyContent: "center", padding: "11px" }}
                onClick={() => navigate("/students")}
              >
                <span>Students &amp; Dues</span>
                <ArrowRight size={15} />
              </button>
              <button
                className="datesheet-primary-button"
                style={{ justifyContent: "center", padding: "11px" }}
                onClick={() => navigate("/rules")}
              >
                <span>Exam Rules</span>
                <ArrowRight size={15} />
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
              <strong>ETIS (Complete Release)</strong>
            </div>
            <div>
              <span>DATABASE</span>
              <strong>SQLite (etis.db)</strong>
            </div>
          </div>
        </section>

        {/* MODULE STATUS TILES */}
        <section className="status-grid">
          <StatusCard
            status="OPEN"
            title="Board"
            description="Central operations and live system overview."
            active
          />

          <StatusCard
            status="OPEN"
            title="Datesheet"
            description={`${stats.subjectsCount} courses · ${stats.repeatersCount} repeaters · Clash-free generator.`}
            onClick={() => navigate("/datesheet")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Halls"
            description={`${stats.hallsCount} rooms · ${stats.totalSeats} seats · Visual seat matrix.`}
            onClick={() => navigate("/halls")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Duties"
            description={`${stats.teachersCount} faculty members · 1:30 duty quota.`}
            onClick={() => navigate("/duties")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Students"
            description={`${stats.allowedStudents}/${stats.totalStudents} eligible · ${stats.unpaidStudents} unpaid dues.`}
            onClick={() => navigate("/students")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Anti-Cheating"
            description="Even/odd row interleaving active across halls."
            onClick={() => navigate("/halls")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Rules"
            description={`${stats.activeRules} active policies · Printable compliance sheet.`}
            onClick={() => navigate("/rules")}
            active
          />

          <StatusCard
            status="OPEN"
            title="Contact"
            description="FAQ bot & direct Exam Cell support desk."
            onClick={() => navigate("/contact")}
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
