// =============================================================================
// FRONTEND STUDENT SIGNUP (/student-signup)
// Dedicated account registration page strictly for STUDENTS.
// Enforces:
//   - Full Name (letters and spaces only, min 3 chars)
//   - University Registration No. (format: F23-BSSE-011 / SP24-BSSE-011)
//   - Valid Gmail address (@gmail.com)
//   - Strong password (min 6 chars, at least 1 uppercase letter & 1 digit)
// Always submits role = "student" to POST /api/signup.
// Faculty / Exam Cell accounts use the separate /signup page instead.
// =============================================================================
import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, GraduationCap } from "lucide-react";
import examBg from "../assets/auth-bg-exam.jpg";
import studyBg from "../assets/auth-bg-study.png";
import { apiUrl } from "../config/api";

export default function StudentSignup() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleStudentSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");

    const trimmedFullName = fullName.trim();
    const trimmedRegNo = registrationNo.trim().toUpperCase();
    const trimmedEmail = email.trim().toLowerCase();

    // 1. Validate full name
    if (!trimmedFullName || /\d/.test(trimmedFullName) || !/^[a-zA-Z\s.'-]{3,}$/.test(trimmedFullName)) {
      setError("Full name must be at least 3 characters and contain only alphabet letters and spaces.");
      return;
    }

    // 2. Validate student registration number (e.g. F23-BSSE-011)
    if (!/^[A-Z]{1,3}\d{2}-[A-Z]+-\d{3}$/.test(trimmedRegNo)) {
      setError("Registration number must follow the format: F23-BSSE-011 or SP24-BSSE-011.");
      return;
    }

    // 3. Validate Gmail address
    if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(trimmedEmail)) {
      setError("Students must register using a valid Gmail address (@gmail.com).");
      return;
    }

    // 4. Validate password strength
    if (
      password.length < 6 ||
      !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      setError("Password must be at least 6 characters and include an uppercase letter and a number.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(apiUrl("/api/signup"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: trimmedFullName,
          registration_no: trimmedRegNo,
          email: trimmedEmail,
          password,
          role: "student",
        }),
      });

      const data = await response.json();
      if (!data.success) {
        setError(data.message || "Could not create student account.");
        return;
      }

      setMessage("Student account created! Redirecting to Student Login...");
      setFullName("");
      setRegistrationNo("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        navigate("/student-login");
      }, 1300);
    } catch {
      setError("Unable to connect to the ETIS server. Make sure the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="auth-page"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(16, 44, 36, 0.78) 0%, rgba(9, 25, 20, 0.86) 100%), url(${studyBg})`,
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
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginBottom: "10px", opacity: 0.92 }}>
            <GraduationCap size={26} />
            <span style={{ fontSize: "13px", fontWeight: 600, letterSpacing: "1px", textTransform: "uppercase" }}>
              Student Registration
            </span>
          </div>
          <h1>ETIS</h1>
          <p>
            Create your Student account to
            <br />
            view Date Sheets, Seating Plans &amp; Rules
          </p>
        </div>

        <div className="auth-form-container">
          <h2>Student Create Account</h2>
          <p className="form-description">
            Register with your university roll number and Gmail address.
          </p>

          {error && <div className="form-error">{error}</div>}
          {message && <div className="form-success">{message}</div>}

          <form onSubmit={handleStudentSignup}>
            <div className="form-group">
              <label htmlFor="st-fullName">Full Name</label>
              <input
                id="st-fullName"
                type="text"
                placeholder="e.g. Ali Ahmed"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="st-regNo">Registration Number</label>
              <input
                id="st-regNo"
                type="text"
                placeholder="e.g. F23-BSSE-011"
                value={registrationNo}
                onChange={(e) => setRegistrationNo(e.target.value.toUpperCase())}
                required
              />
              <small style={{ color: "#686158", fontSize: "12px", marginTop: "4px" }}>
                Format: F23-BSSE-011 (Session &amp; Year - Program - Roll No.)
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="st-email">Gmail Address</label>
              <input
                id="st-email"
                type="email"
                placeholder="student@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="st-password">Password</label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  id="st-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Min 6 chars, 1 uppercase & 1 number"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: "44px" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "#686158",
                  }}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="st-confirm">Confirm Password</label>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  id="st-confirm"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  style={{ paddingRight: "44px" }}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "#686158",
                  }}
                >
                  {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? "Creating Student Account..." : "Create Student Account"}
            </button>
          </form>

          <div className="auth-footer">
            Already have a student account? <Link to="/student-login">Student Login</Link>
          </div>
          <div className="auth-footer" style={{ marginTop: "6px" }}>
            Faculty / Exam Cell? <Link to="/signup">Create Faculty Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
