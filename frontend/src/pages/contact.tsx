// FRONTEND CONTACT: Contact page with Exam Cell inquiry form and interactive ETIS FAQ chatbot.
// Change notes: comments in this file describe how common settings affect the page.
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bot,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  DoorOpen,
  LayoutDashboard,
  ListChecks,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  Send,
  User,
} from "lucide-react";
import Sidebar from "./sidebar";
import "../contact.css";

// LABEL: Backend API base URL.
// Change the fallback "http://127.0.0.1:8000" to another URL to send contact requests to another FastAPI server.
// If VITE_API_URL is set, that environment value is used instead.
const API = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://127.0.0.1:8000";

interface FaqMenuItem {
  id: string;
  question: string;
}

interface ChatMessage {
  id: number;
  sender: "bot" | "user";
  text: string;
  time: string;
}

// LABEL: Offline FAQ menu (mirrors backend/main.py FAQ_MENU_ITEMS).
const DEFAULT_FAQ_MENU: FaqMenuItem[] = [
  { id: "1", question: "What is the latest published date sheet?" },
  { id: "2", question: "How do I find my hall and seating plan?" },
  { id: "3", question: "What are the examination rules?" },
  { id: "4", question: "Tell me about Foundation University Islamabad (FUI)" },
  { id: "5", question: "What is the admit card & reporting policy?" },
  { id: "6", question: "How do I register / login (Student vs Faculty)?" },
  { id: "7", question: "How can I contact the Examination Cell?" },
  { id: "8", question: "Exit" },
];

// LABEL: Offline fallback answers when the FastAPI backend is unreachable.
const LOCAL_FAQ_FALLBACK = (question: string): string => {
  const q = question.trim().toLowerCase();
  if (q === "1" || q.includes("date sheet") || q.includes("datesheet") || q.includes("schedule")) {
    return "Open the Student Portal -> 'Date Sheet' tab to view and download the latest published timetable (CSV or PDF).";
  }
  if (q === "2" || q.includes("seat") || q.includes("hall") || q.includes("room")) {
    return "Open the Student Portal -> 'Seating Plan', select the exam date and hall, and type your Roll Number to highlight your seat.";
  }
  if (q === "3" || q.includes("rule") || q.includes("regulation")) {
    return "Key rules: Bring Admit Card & original Student ID, arrive 15 min early, no mobile phones/smartwatches, and sit only in your assigned seat.";
  }
  if (q === "4" || q.includes("fui") || q.includes("university") || q.includes("campus")) {
    return "Foundation University Islamabad (FUI) — Dept. of Software Engineering, Academic Block II, Room 204. Email: examcell.se@fui.edu.pk | Ext. 240.";
  }
  if (q === "5" || q.includes("admit") || q.includes("id card") || q.includes("late")) {
    return "Bring your printed Admit Card and original Student ID card. Report 15 min early; entry closes 20 min after paper distribution.";
  }
  if (q === "6" || q.includes("register") || q.includes("login") || q.includes("signup")) {
    return "Students register at /student-signup (format F23-BSSE-011 + Gmail). Faculty register at /signup (Faculty ID + university/Gmail email).";
  }
  if (q === "7" || q.includes("contact") || q.includes("email") || q.includes("phone") || q.includes("hours")) {
    return "Exam Cell: Academic Block II, Room 204 | examcell.se@fui.edu.pk | +92 (51) 515-1437 Ext. 240 | Mon–Fri 08:30 AM – 04:00 PM.";
  }
  if (q === "8" || q === "exit" || q === "bye") {
    return "Goodbye! Best of luck with your exams at Foundation University Islamabad!";
  }
  return "Ask me about Date Sheet, Seating Plan, Exam Rules, FUI campus info, Admit Cards, Registration, Repeaters, Fees, GPA, or Exam Cell contact!";
};

const nowTime = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export default function ContactPage() {
  const navigate = useNavigate();

  // ── Chatbot state ──
  const [faqMenu, setFaqMenu] = useState<FaqMenuItem[]>(DEFAULT_FAQ_MENU);
  const [showMenu, setShowMenu] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      sender: "bot",
      text: "Welcome to ETIS & FUI Assistant! Pick a question (1–8) from the menu above or ask anything about exams, rules, seating, GPA, repeaters, or Foundation University Islamabad.",
      time: nowTime(),
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // ── Contact form state ──
  const [name, setName] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    // Change /api/contact/menu only if the backend route changes.
    // If fetch fails or data/menu is invalid, the component intentionally keeps DEFAULT_FAQ_MENU.
    fetch(`${API}/api/contact/menu`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.menu && Array.isArray(data.menu) && data.menu.length > 0) {
          setFaqMenu(data.menu);
        }
      })
      .catch(() => {
        // Keep default menu if backend is not reachable
      });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  async function askChatbot(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isTyping) return;

    if (sessionEnded) {
      setSessionEnded(false);
    }

    const userMsg: ChatMessage = {
      id: Date.now(),
      sender: "user",
      text: trimmed,
      time: nowTime(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setIsTyping(true);

    let answer = "";
    try {
      // Change /api/contact/faq only if the backend FAQ route changes.
      const res = await fetch(`${API}/api/contact/faq`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      if (res.ok) {
        const data = await res.json();
        answer = data.answer ?? LOCAL_FAQ_FALLBACK(trimmed);
      } else {
        answer = LOCAL_FAQ_FALLBACK(trimmed);
      }
    } catch {
      answer = LOCAL_FAQ_FALLBACK(trimmed);
    }

    // Change 260 to a smaller or larger value to make the typing delay shorter or longer.
    setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: "bot",
          text: answer,
          time: nowTime(),
        },
      ]);
      if (
        trimmed === "8" ||
        trimmed.toLowerCase() === "exit" ||
        answer.trim().toLowerCase().startsWith("goodbye")
      ) {
        setSessionEnded(true);
      }
    }, 260);
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault();
    askChatbot(chatInput);
  }

  function resetChat() {
    setSessionEnded(false);
    setShowMenu(true);
    setMessages([
      {
        id: Date.now(),
        sender: "bot",
        text: "Session restarted. Pick any question from the ETIS FAQ menu or type a number (1–5).",
        time: nowTime(),
      },
    ]);
  }

  async function handleContactSubmit(e: FormEvent) {
    e.preventDefault();
    setFormStatus(null);

    if (!name.trim() || !email.trim() || !message.trim()) {
      setFormStatus({
        type: "error",
        text: "Please fill in your name, email, and message.",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Change /api/contact/message only if the backend contact route changes.
      // The JSON keys must match ContactMessageRequest in backend/main.py.
      const res = await fetch(`${API}/api/contact/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          registration_no: registrationNo,
          email,
          subject: subject || "General Inquiry",
          message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setFormStatus({
          type: "success",
          text: data.message ?? "Your message has been sent to the Examination Cell.",
        });
        setName("");
        setRegistrationNo("");
        setEmail("");
        setSubject("");
        setMessage("");
      } else {
        setFormStatus({
          type: "error",
          text: data.message ?? "Could not send message. Please try again.",
        });
      }
    } catch {
      setFormStatus({
        type: "error",
        text: "Unable to reach the backend server. Please ensure FastAPI is running on port 8000.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="dashboard">
      <Sidebar />

      <main className="main-content ct-page">
        <div className="top-bar">
          <span>Contact &amp; Support · Exam Cell Helpdesk</span>
          <span className="api-status">FAQ Chatbot Online</span>
        </div>

        <section className="ct-hero">
          <p className="ct-eyebrow">DEPARTMENT OF SOFTWARE ENGINEERING · EXAM CELL</p>
          <h2>Contact &amp; FAQ Assistant</h2>
          <p>
            Need help with exam registration, roll numbers, or date sheet schedules? Use the
            instant <b>ETIS FAQ Chatbot</b> on the right or send a direct inquiry to the
            Examination Cell.
          </p>
        </section>

        <div className="ct-layout">
          {/* LEFT COLUMN: Contact Info + Direct Message Form */}
          <div>
            <div className="ct-info-grid">
              <div className="ct-info-card">
                <div className="ct-info-icon">
                  <MapPin size={19} />
                </div>
                <div className="ct-info-body">
                  <h4>Examination Cell</h4>
                  <p>Academic Block II, Room 204, Foundation University Islamabad</p>
                </div>
              </div>

              <div className="ct-info-card">
                <div className="ct-info-icon">
                  <Mail size={19} />
                </div>
                <div className="ct-info-body">
                  <h4>Official Email</h4>
                  <p>examcell.se@fui.edu.pk</p>
                </div>
              </div>

              <div className="ct-info-card">
                <div className="ct-info-icon">
                  <Phone size={19} />
                </div>
                <div className="ct-info-body">
                  <h4>Helpdesk Extension</h4>
                  <p>+92 (51) 515-1437 · Ext. 240</p>
                </div>
              </div>

              <div className="ct-info-card">
                <div className="ct-info-icon">
                  <Clock size={19} />
                </div>
                <div className="ct-info-body">
                  <h4>Office Hours</h4>
                  <p>Mon – Fri · 08:30 AM – 04:00 PM</p>
                </div>
              </div>
            </div>

            <div className="ct-card">
              <div className="ct-card-head">
                <h3>Send a Direct Inquiry</h3>
                <span>Response within 1 working day</span>
              </div>

              <form onSubmit={handleContactSubmit}>
                <div className="ct-form-row">
                  <div className="ct-field">
                    <label htmlFor="ct-name">Full Name</label>
                    <input
                      id="ct-name"
                      type="text"
                      placeholder="e.g. Ali Ahmed"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="ct-field">
                    <label htmlFor="ct-reg">Roll / Registration No.</label>
                    <input
                      id="ct-reg"
                      type="text"
                      placeholder="e.g. SE-2023-045"
                      value={registrationNo}
                      onChange={(e) => setRegistrationNo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="ct-form-row">
                  <div className="ct-field">
                    <label htmlFor="ct-email">University Email</label>
                    <input
                      id="ct-email"
                      type="email"
                      placeholder="student@fui.edu.pk"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="ct-field">
                    <label htmlFor="ct-subject">Subject</label>
                    <input
                      id="ct-subject"
                      type="text"
                      placeholder="Date sheet clash / Seating query"
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                    />
                  </div>
                </div>

                <div className="ct-field">
                  <label htmlFor="ct-message">Message</label>
                  <textarea
                    id="ct-message"
                    placeholder="Describe your question or issue for the Examination Cell..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>

                {formStatus && (
                  <div className={`ct-alert ${formStatus.type}`}>
                    {formStatus.type === "success" && <CheckCircle2 size={16} />}
                    <span>{formStatus.text}</span>
                  </div>
                )}

                <button type="submit" className="ct-submit-btn" disabled={submitting}>
                  <Send size={16} />
                  <span>{submitting ? "Sending Inquiry..." : "Send Message to Exam Cell"}</span>
                </button>
              </form>

              <div className="ct-quick-links">
                <button
                  type="button"
                  className="ct-quick-link"
                  onClick={() => navigate("/dashboard")}
                >
                  <LayoutDashboard size={14} />
                  <span>Operations Board</span>
                </button>
                <button
                  type="button"
                  className="ct-quick-link"
                  onClick={() => navigate("/datesheet")}
                >
                  <CalendarDays size={14} />
                  <span>View Date Sheet</span>
                </button>
                <button
                  type="button"
                  className="ct-quick-link"
                  onClick={() => navigate("/halls")}
                >
                  <DoorOpen size={14} />
                  <span>Hall &amp; Seating Plan</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: ETIS FAQ Chatbot */}
          <section className="ct-chatbot" aria-label="ETIS FAQ Chatbot">
            <div className="ct-bot-header">
              <div className="ct-bot-identity">
                <div className="ct-bot-avatar">
                  <Bot size={21} />
                </div>
                <div>
                  <h3>ETIS FAQ Assistant</h3>
                  <div className="ct-bot-status">
                    <span className="ct-status-dot" />
                    <span>Connected · FAQ Server</span>
                  </div>
                </div>
              </div>

              <div className="ct-bot-actions">
                <button
                  type="button"
                  className="ct-icon-btn"
                  onClick={() => setShowMenu((prev) => !prev)}
                  title="Toggle question menu"
                >
                  <ListChecks size={14} />
                  <span>{showMenu ? "Hide Menu" : "Menu"}</span>
                </button>
                <button
                  type="button"
                  className="ct-icon-btn"
                  onClick={resetChat}
                  title="Reset conversation"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            {showMenu && (
              <div className="ct-menu-panel">
                <div className="ct-menu-title">
                  <span>ETIS FAQ · Questions You Can Ask</span>
                  <small>Click or type 1–8</small>
                </div>
                <div className="ct-menu-list">
                  {faqMenu.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`ct-menu-item ${item.id === "8" ? "exit" : ""}`}
                      onClick={() => askChatbot(item.id)}
                      disabled={isTyping}
                    >
                      <span className="ct-menu-num">{item.id}</span>
                      <span>{item.question}</span>
                      <ChevronRight size={15} className="ct-menu-arrow" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="ct-messages">
              {messages.map((msg) => (
                <div key={msg.id} className={`ct-msg-row ${msg.sender}`}>
                  <div className="ct-msg-avatar">
                    {msg.sender === "bot" ? <Bot size={15} /> : <User size={15} />}
                  </div>
                  <div className="ct-bubble" style={{ whiteSpace: "pre-line" }}>
                    {msg.text}
                    <span className="ct-msg-time">{msg.time}</span>
                  </div>
                </div>
              ))}

              {isTyping && (
                <div className="ct-msg-row bot">
                  <div className="ct-msg-avatar">
                    <Bot size={15} />
                  </div>
                  <div className="ct-bubble">
                    <div className="ct-typing" aria-label="Bot is typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {sessionEnded && (
              <div className="ct-session-ended">
                <span>FAQ session ended.</span>
                <button type="button" onClick={resetChat}>
                  Start New Chat
                </button>
              </div>
            )}

            <form className="ct-chat-input" onSubmit={handleChatSubmit}>
              <input
                type="text"
                placeholder="Ask anything about FUI, date sheet, seating, rules, GPA, repeaters, or type 1–8..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isTyping}
              />
              <button
                type="submit"
                className="ct-send-btn"
                disabled={isTyping || !chatInput.trim()}
                aria-label="Send question"
              >
                <Send size={17} />
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
