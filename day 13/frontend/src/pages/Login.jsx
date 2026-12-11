import { ArrowRight, Check, LockKeyhole, Sparkles } from "lucide-react";
import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function Login() {
  const { user, isLoading, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isRegistering, setIsRegistering] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isLoading) return <div className="loading-screen"><span className="loading-mark">P</span></div>;
  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      if (isRegistering) await register(form);
      else await login({ email: form.email, password: form.password });
      navigate("/", { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-aside">
        <a className="brand-lockup auth-brand" href="/">
          <span className="brand-mark">P</span><span><strong>PulseWorks</strong><small>TEAM WORKSPACE</small></span>
        </a>
        <div className="auth-promo">
          <div className="promo-orbit"><Sparkles size={19} /></div>
          <p className="eyebrow">A CALMER WAY TO COLLABORATE</p>
          <h1>Make good work<br />happen, together.</h1>
          <p className="promo-copy">Bring your team, tasks, and ideas into one thoughtful workspace.</p>
          <div className="promo-checks">
            <span><Check size={15} /> Keep every project moving</span>
            <span><Check size={15} /> Know what needs your attention</span>
            <span><Check size={15} /> Stay in sync with your team</span>
          </div>
        </div>
        <div className="auth-footer">© 2026 PulseWorks AI <span>•</span> Built for teams that care</div>
      </section>
      <section className="auth-main">
        <div className="auth-card">
          <span className="auth-lock"><LockKeyhole size={19} /></span>
          <p className="eyebrow">YOUR WORKSPACE AWAITS</p>
          <h2>{isRegistering ? "Create your account" : "Welcome back"}</h2>
          <p className="auth-subtitle">
            {isRegistering ? "Start a workspace and bring your team together." : "Sign in to pick up where you left off."}
          </p>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <form onSubmit={submit} className="auth-form">
            {isRegistering && (
              <label>
                Full name
                <input autoComplete="name" required minLength={2} maxLength={80} value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Alex Morgan" />
              </label>
            )}
            <label>
              Work email
              <input autoComplete="email" type="email" required value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" />
            </label>
            <label>
              Password
              <input autoComplete={isRegistering ? "new-password" : "current-password"} type="password"
                required minLength={isRegistering ? 8 : 1} maxLength={72} value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                placeholder={isRegistering ? "At least 8 characters" : "Enter your password"} />
            </label>
            <button className="button button-primary auth-submit" disabled={isSubmitting}>
              {isSubmitting ? "Please wait…" : isRegistering ? "Create workspace" : "Log in"}
              {!isSubmitting && <ArrowRight size={16} />}
            </button>
          </form>
          <p className="auth-switch">
            {isRegistering ? "Already have an account?" : "New to PulseWorks?"}{" "}
            <button type="button" onClick={() => { setIsRegistering(!isRegistering); setError(""); }}>
              {isRegistering ? "Log in" : "Create a workspace"}
            </button>
          </p>
          {isRegistering && <p className="first-admin-note">The first account created becomes the workspace administrator.</p>}
        </div>
        <div className="auth-security"><LockKeyhole size={13} /> Your workspace is private and secure</div>
      </section>
    </main>
  );
}
