// FRONTEND STUDENT LOGIN: Dedicated login page for students to enter the read-only ETIS Student Portal.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import examBg from "../assets/auth-bg-exam.jpg";
import { apiUrl } from "../config/api";

export default function StudentLogin() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleStudentLogin(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(apiUrl("/api/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          // Enforce student role separation on the backend.
          expected_role: "student",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.message || "Invalid email or password.");
        return;
      }

      sessionStorage.setItem("etis_student", JSON.stringify(data.user));
      navigate("/student");
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="auth-page"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(16, 44, 36, 0.78) 0%, rgba(9, 25, 20, 0.86) 100%), url(${examBg})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        backgroundAttachment: "fixed",
      }}
    >
      <div
        className="auth-card"
        style={{
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          backgroundColor: "rgba(251, 250, 246, 0.96)",
          boxShadow: "0 25px 65px rgba(0, 0, 0, 0.35)",
          border: "1px solid rgba(255, 255, 255, 0.4)",
        }}
      >
        <div
          className="auth-brand"
          style={{
            backgroundImage: `linear-gradient(145deg, rgba(23, 75, 61, 0.90) 0%, rgba(14, 45, 36, 0.95) 100%), url(${examBg})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "10px", opacity: 0.9 }}>
            <GraduationCap size={26} />
            <span style={{ fontSize: "13px", fontWeight: 600, letterSpacing: "1px", textTransform: "uppercase" }}>
              Student Portal
            </span>
          </div>
          <h1>ETIS-SYSTEM</h1>
          <p>
            View Date Sheet, Seating Plan,
            <br />
            Exam Rules &amp; Submit Queries
          </p>
        </div>

        <div className="auth-form-container">
          <h2>Student Login</h2>
          <p className="form-description">
            Sign in with your student account to view published exam schedules.
          </p>

          <form onSubmit={handleStudentLogin}>
            <div className="form-group">
              <label htmlFor="student-email">Email</label>
              <input
                id="student-email"
                type="email"
                placeholder="Enter your Gmail"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="student-password">Password</label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  id="student-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  style={{ paddingRight: "44px" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title={showPassword ? "Hide password" : "Show password"}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  style={{
                    position: "absolute",
                    right: "12px",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    padding: "4px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#686158",
                  }}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && (
              <p style={{ color: "red", marginBottom: "12px" }}>{error}</p>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Enter Student Portal"}
            </button>
          </form>

          <p className="auth-footer">
            New student? <Link to="/student-signup">Create Student Account</Link>
          </p>
          <p className="auth-footer" style={{ marginTop: "6px" }}>
            Faculty / Exam Cell? <Link to="/login">Faculty Login</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
