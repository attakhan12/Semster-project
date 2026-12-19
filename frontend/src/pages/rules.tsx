// FRONTEND RULES: Examination Rules and Regulations management page connected to /api/rules.
// Change notes: comments label settings and explain their visible/API effects.
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  DoorOpen,
  LayoutDashboard,
  Mail,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import Sidebar from "./sidebar";
import "../rules.css";

// LABEL: Backend API base URL.
// Change fallback "http://127.0.0.1:8000" to use another FastAPI server when VITE_API_URL is unset.
const API = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://127.0.0.1:8000";

type Severity = "Mandatory" | "Strict" | "Advisory";

interface ExamRule {
  id: number;
  code: string;
  title: string;
  category: string;
  severity: Severity;
  applies_to: string;
  description: string;
  is_active: boolean;
}

// LABEL: Category filter choices.
// Add/remove categories here to change filter tabs. The modal has All removed automatically.
const CATEGORIES = [
  "All",
  "Student Conduct",
  "Seating & Hall",
  "Invigilation",
  "Unfair Means",
  "Grading & Papers",
];

const EMPTY_FORM = {
  code: "",
  title: "",
  category: "Student Conduct",
  severity: "Mandatory" as Severity,
  applies_to: "All Students",
  description: "",
  is_active: true,
};

export default function RulesPage() {
  const navigate = useNavigate();
  const [rules, setRules] = useState<ExamRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<ExamRule | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  async function loadRules() {
    setLoading(true);
    setError(null);
    try {
      // Change /api/rules only if the backend list route changes.
      const res = await fetch(`${API}/api/rules`);
      if (!res.ok) throw new Error(`Failed to load rules (${res.status})`);
      const data = await res.json();
      setRules(Array.isArray(data.rules) ? data.rules : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Ensure the FastAPI backend is running on port 8000.`
          : "Could not load rules."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRules();
  }, []);

  const filteredRules = useMemo(() => {
    // Change the searched fields below to include/exclude rule properties from text search.
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      const matchCategory = category === "All" || r.category === category;
      const matchSearch =
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q);
      return matchCategory && matchSearch;
    });
  }, [rules, category, search]);

  const stats = useMemo(() => {
    const total = rules.length;
    const active = rules.filter((r) => r.is_active).length;
    const critical = rules.filter(
      (r) => r.severity === "Mandatory" || r.severity === "Strict"
    ).length;
    const cats = new Set(rules.map((r) => r.category)).size;
    return { total, active, critical, cats };
  }, [rules]);

  function openCreateModal() {
    setEditingRule(null);
    // Change "R-" to another prefix or padStart length to change suggested new rule codes.
    const nextNum = String(rules.length + 1).padStart(2, "0");
    setForm({ ...EMPTY_FORM, code: `R-${nextNum}` });
    setModalOpen(true);
  }

  function openEditModal(rule: ExamRule) {
    setEditingRule(rule);
    setForm({
      code: rule.code,
      title: rule.title,
      category: rule.category,
      severity: rule.severity,
      applies_to: rule.applies_to,
      description: rule.description,
      is_active: rule.is_active,
    });
    setModalOpen(true);
  }

  async function handleSaveRule(e: FormEvent) {
    e.preventDefault();
    if (!form.code.trim() || !form.title.trim() || !form.description.trim()) return;

    setSaving(true);
    setError(null);
    try {
      // Change /api/rules if the backend create/update base route changes.
      const url = editingRule
        ? `${API}/api/rules/${editingRule.id}`
        : `${API}/api/rules`;
      const method = editingRule ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail ?? "Failed to save rule");
      }
      setModalOpen(false);
      await loadRules();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save rule.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(rule: ExamRule) {
    try {
      // Change /api/rules/{id} only if the backend update route changes.
      const res = await fetch(`${API}/api/rules/${rule.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !rule.is_active }),
      });
      if (res.ok) {
        setRules((prev) =>
          prev.map((r) =>
            r.id === rule.id ? { ...r, is_active: !r.is_active } : r
          )
        );
      }
    } catch {
      setError("Could not update rule status.");
    }
  }

  async function handleDeleteRule(rule: ExamRule) {
    try {
      // Change /api/rules/{id} only if the backend delete route changes.
      const res = await fetch(`${API}/api/rules/${rule.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRules((prev) => prev.filter((r) => r.id !== rule.id));
      }
    } catch {
      setError("Could not delete rule.");
    }
  }

  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content rl-page">
        <div className="top-bar">
          <span>Examination Rules &amp; Compliance · Exam Cell</span>
          <span className="api-status">SQLite Rules Synced</span>
        </div>

        <section className="rl-hero">
          <div>
            <p className="rl-eyebrow">DEPARTMENT OF SOFTWARE ENGINEERING · EXAM CELL</p>
            <h2>Examination Rules &amp; Regulations</h2>
            <p>
              Official conduct, hall seating, invigilation, and Unfair Means (UFM) guidelines
              enforced across all Midterm and Final examinations.
            </p>
          </div>

          <div className="rl-hero-actions">
            <button type="button" className="rl-btn" onClick={() => window.print()}>
              <Printer size={16} />
              <span>Print Rules</span>
            </button>
            <button type="button" className="rl-btn primary" onClick={openCreateModal}>
              <Plus size={16} />
              <span>Add Rule</span>
            </button>
          </div>
        </section>

        <section className="rl-stats">
          <div className="rl-stat">
            <div className="rl-stat-label">Total Rules</div>
            <div className="rl-stat-value">{stats.total}</div>
            <div className="rl-stat-sub">Published guidelines</div>
          </div>
          <div className="rl-stat">
            <div className="rl-stat-label">Active Policies</div>
            <div className="rl-stat-value">{stats.active}</div>
            <div className="rl-stat-sub">Currently enforced</div>
          </div>
          <div className="rl-stat">
            <div className="rl-stat-label">Mandatory / Strict</div>
            <div className="rl-stat-value">{stats.critical}</div>
            <div className="rl-stat-sub">Zero-tolerance compliance</div>
          </div>
          <div className="rl-stat">
            <div className="rl-stat-label">Categories</div>
            <div className="rl-stat-value">{stats.cats}</div>
            <div className="rl-stat-sub">Policy domains</div>
          </div>
        </section>

        <div className="rl-toolbar">
          <div className="rl-tabs" role="tablist" aria-label="Rule categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={category === cat ? "on" : ""}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="rl-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Search rule code, title, or keyword..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {error && <div className="rl-banner">{error}</div>}

        <section className="rl-grid">
          {loading ? (
            <div className="rl-empty">Loading examination rules...</div>
          ) : filteredRules.length === 0 ? (
            <div className="rl-empty">
              No examination rules match your filter. Try clearing the search or add a new rule.
            </div>
          ) : (
            filteredRules.map((rule) => (
              <article
                key={rule.id}
                className={`rl-card ${rule.is_active ? "" : "inactive"}`}
              >
                <div className="rl-card-top">
                  <div className="rl-badges">
                    <span className="rl-code">{rule.code}</span>
                    <span className={`rl-sev ${rule.severity}`}>{rule.severity}</span>
                  </div>

                  <div className="rl-actions">
                    <button
                      type="button"
                      className="rl-icon-btn"
                      onClick={() => openEditModal(rule)}
                      title="Edit rule"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="rl-icon-btn danger"
                      onClick={() => handleDeleteRule(rule)}
                      title="Delete rule"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <h3>{rule.title}</h3>
                <p>{rule.description}</p>

                <div className="rl-card-foot">
                  <div className="rl-meta">
                    <span className="rl-chip">{rule.category}</span>
                    <span>Applies to: {rule.applies_to}</span>
                  </div>

                  <button
                    type="button"
                    className={`rl-toggle ${rule.is_active ? "" : "off"}`}
                    onClick={() => handleToggleActive(rule)}
                  >
                    {rule.is_active ? (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert size={14} />
                        <span>Paused</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>

        <div className="rl-links">
          <button
            type="button"
            className="rl-link-pill"
            onClick={() => navigate("/dashboard")}
          >
            <LayoutDashboard size={14} />
            <span>Operations Board</span>
          </button>
          <button
            type="button"
            className="rl-link-pill"
            onClick={() => navigate("/datesheet")}
          >
            <CalendarDays size={14} />
            <span>Date Sheet</span>
          </button>
          <button
            type="button"
            className="rl-link-pill"
            onClick={() => navigate("/halls")}
          >
            <DoorOpen size={14} />
            <span>Halls &amp; Seating</span>
          </button>
          <button
            type="button"
            className="rl-link-pill"
            onClick={() => navigate("/contact")}
          >
            <Mail size={14} />
            <span>Contact &amp; FAQ Bot</span>
          </button>
        </div>

        {modalOpen && (
          <div className="rl-modal-backdrop" onClick={() => setModalOpen(false)}>
            <div className="rl-modal" onClick={(e) => e.stopPropagation()}>
              <div className="rl-modal-head">
                <h3>{editingRule ? "Edit Examination Rule" : "Add Examination Rule"}</h3>
                <button
                  type="button"
                  className="rl-icon-btn"
                  onClick={() => setModalOpen(false)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveRule}>
                <div className="rl-form-grid">
                  <div className="rl-field">
                    <label htmlFor="rl-code">Rule Code</label>
                    <input
                      id="rl-code"
                      type="text"
                      placeholder="R-09"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      required
                    />
                  </div>

                  <div className="rl-field">
                    <label htmlFor="rl-severity">Severity</label>
                    <select
                      id="rl-severity"
                      value={form.severity}
                      onChange={(e) =>
                        setForm({ ...form, severity: e.target.value as Severity })
                      }
                    >
                      <option value="Mandatory">Mandatory</option>
                      <option value="Strict">Strict</option>
                      <option value="Advisory">Advisory</option>
                    </select>
                  </div>
                </div>

                <div className="rl-field">
                  <label htmlFor="rl-title">Rule Title</label>
                  <input
                    id="rl-title"
                    type="text"
                    placeholder="e.g. Admit Card Verification at Gate"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>

                <div className="rl-form-grid">
                  <div className="rl-field">
                    <label htmlFor="rl-cat">Category</label>
                    <select
                      id="rl-cat"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                    >
                      {CATEGORIES.filter((c) => c !== "All").map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rl-field">
                    <label htmlFor="rl-applies">Applies To</label>
                    <input
                      id="rl-applies"
                      type="text"
                      placeholder="All Students / Invigilators"
                      value={form.applies_to}
                      onChange={(e) => setForm({ ...form, applies_to: e.target.value })}
                    />
                  </div>
                </div>

                <div className="rl-field">
                  <label htmlFor="rl-desc">Description</label>
                  <textarea
                    id="rl-desc"
                    placeholder="Full policy details..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    required
                  />
                </div>

                <div className="rl-modal-actions">
                  <button
                    type="button"
                    className="rl-btn"
                    onClick={() => setModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rl-btn primary" disabled={saving}>
                    {saving ? "Saving..." : editingRule ? "Save Changes" : "Create Rule"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
