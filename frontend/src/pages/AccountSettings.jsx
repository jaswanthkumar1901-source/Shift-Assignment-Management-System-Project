import { useEffect, useId, useRef, useState } from "react";
import { Heading, Notice } from "../components/UI";
import { useAuth } from "../context/session";


function PersonalDetails() {
  const { user, updateProfile } = useAuth();
  const [feedback, setFeedback] = useState({});
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setFeedback({});
    try {
      await updateProfile(values);
      setFeedback({ success: "Personal details saved." });
    } catch (error) { setFeedback({ error }); }
    finally { setBusy(false); }
  };
  return <section className="panel settings-panel" aria-labelledby="details-title">
    <h2 id="details-title">Personal details</h2>
    <form onSubmit={submit} aria-busy={busy}>
      <Notice {...feedback} />
      <label>Display name<input name="name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={user.name} /></label>
      <label>Phone number<input name="phone" type="tel" autoComplete="tel" maxLength={16} aria-describedby="phone-help" defaultValue={user.phone || ""} /></label>
      <p className="muted" id="phone-help">Optional. Include the country code, for example +12025550123.</p>
      <div className="form-grid">
        <label>Email address<input value={user.email} readOnly /></label>
        <label>Account role<input value={user.role} readOnly /></label>
      </div>
      <div className="actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save details"}</button></div>
    </form>
  </section>;
}

function PasswordField({ label, name, autoComplete, inputRef, ...rules }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="password">
      <input id={id} name={name} ref={inputRef} autoComplete={autoComplete}
        type={visible ? "text" : "password"} required {...rules} />
      <button type="button" aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-controls={id} onClick={() => setVisible(shown => !shown)}>
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  </div>;
}

function PasswordForm({ onCancel }) {
  const { request, finishPasswordChange } = useAuth();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const currentField = useRef(null);
  useEffect(() => { currentField.current?.focus(); }, []);
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    const { currentPassword, newPassword, confirmPassword } = body;
    const bytes = password => new TextEncoder().encode(password).length;
    let message;
    if (!currentPassword || bytes(currentPassword) > 72) {
      message = "Enter your current password.";
    } else if (!newPassword.trim() || newPassword.length < 12 || newPassword.length > 32 || bytes(newPassword) > 72) {
      message = "Use 12 to 32 characters and at most 72 UTF-8 bytes for the new password.";
    } else if (newPassword === currentPassword) {
      message = "Choose a different password from your current password.";
    } else if (newPassword !== confirmPassword) {
      message = "The new passwords must match.";
    }
    if (message) { setError(new Error(message)); return; }
    setBusy(true);
    setError(null);
    try {
      await request("/api/auth/password", { method: "PATCH", body });
      form.reset();
      finishPasswordChange();
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };

  return <form id="password-change-form" onSubmit={submit} noValidate aria-busy={busy}>
    <Notice error={error} />
    <PasswordField label="Current password" name="currentPassword" autoComplete="current-password" inputRef={currentField} />
    <PasswordField label="New password" name="newPassword" autoComplete="new-password"
      minLength={12} maxLength={32} aria-describedby="password-help" />
    <p id="password-help" className="muted">Use a unique passphrase of 12 to 32 characters.</p>
    <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" maxLength={32} />
    <div className="actions">
      <button type="button" disabled={busy} onClick={onCancel}>Cancel</button>
      <button className="primary" disabled={busy}>{busy ? "Changing password…" : "Save new password"}</button>
    </div>
  </form>;
}

function Security() {
  const [expanded, setExpanded] = useState(false);
  const opener = useRef(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!expanded && restoreFocus.current) {
      restoreFocus.current = false;
      opener.current?.focus();
    }
  }, [expanded]);
  const cancel = () => {
    restoreFocus.current = true;
    setExpanded(false);
  };
  return <section className="panel settings-panel" aria-labelledby="security-title">
    <h2 id="security-title">Security</h2>
    <p className="muted">Changing your password signs you out on all devices.</p>
    <div hidden={!expanded} id="password-change-panel">
      {expanded && <PasswordForm onCancel={cancel} />}
    </div>
    {!expanded && <div className="actions">
      <button type="button" ref={opener} aria-expanded={false} aria-controls="password-change-panel"
        onClick={() => setExpanded(true)}>Change password</button>
    </div>}
  </section>;
}

export default function AccountSettings() {
  return <><Heading title="Account settings" />
    <div className="settings-grid"><PersonalDetails /><Security /></div>
  </>;
}
