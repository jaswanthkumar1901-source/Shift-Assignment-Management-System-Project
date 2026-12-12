import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/session";
import { authApi } from "../services/api";
import { validateAuth } from "../utils/forms";
import { Notice } from "../components/UI";

export default function AuthPage({ register = false }) {
  const { login, pending, user } = useAuth();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  if (user) return <Navigate replace to={user.role === "MANAGER" ? "/manager" : "/staff"} />;
  const submit = async event => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const message = validateAuth(fields, register);
    setError(message ? new Error(message) : null);
    if (message) return;
    setBusy(true);
    try {
      if (register) {
        await authApi.register(fields.name.trim(), fields.email.trim(), fields.password);
        navigate("/login", { replace: true, state: { registered: true } });
      } else await login(fields.email.trim(), fields.password);
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };
  return <main className="auth-shell">
    <section className="auth-content">
      <div className="brand"><span className="brand-mark" aria-hidden="true">▥</span> Shiftboard</div>
      <div className="auth-form">
        <h1>{register ? "Create a staff account" : "Welcome back"}</h1>
        <p>{register ? "Register to view the shifts assigned to you." : "Sign in to your scheduling workspace."}</p>
        <Notice error={error} success={!register && location.state?.registered ? "Account created. You can now sign in." : null} />
        <form onSubmit={submit} noValidate>
          {register && <label>Full name<input name="name" autoComplete="name" required /></label>}
          <label>Email address<input name="email" type="email" autoComplete="email" required /></label>
          <div><label htmlFor="password">Password</label>
            <div className="password"><input id="password" name="password" type={visible ? "text" : "password"} required autoComplete={register ? "new-password" : "current-password"} />
              <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"} password</button></div></div>
          <button className="primary" disabled={busy || pending}>{busy || pending ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        </form>
        <p>{register ? <Link to="/login">Back to sign in</Link> : <>New staff member? <Link to="/register">Create an account</Link></>}</p>
      </div>
    </section>
    <div className="auth-art" aria-hidden="true"><div className="art-grid">{Array.from({ length: 28 }, (_, i) => <i key={i} />)}</div></div>
  </main>;
}
