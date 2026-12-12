import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

export function Heading({ title, description, action }) {
  return <div className="heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function Notice({ error, success, retry }) {
  if (!error && !success) return null;
  return <div className={error ? "notice error" : "notice success"} role={error ? "alert" : "status"}>
    <span>{error?.message || success}</span>{retry && <button type="button" onClick={retry}>Try again</button>}
  </div>;
}
export function LoadState({ resource, children }) {
  if (resource.loading) return <div className="loading" role="status"><span className="spinner" /> Loading…</div>;
  if (resource.error) return <Notice error={resource.error} retry={resource.reload} />;
  return children(resource.data);
}
export function Empty({ children }) {
  return <div className="empty"><span aria-hidden="true">◇</span><p>{children}</p></div>;
}
export function Search({ label, value, onChange, maxLength }) {
  return <label className="search">{label}<input type="search" value={value} maxLength={maxLength} onChange={e => onChange(e.target.value)} placeholder={label} /></label>;
}
export function ActionLink({ to, children, primary = false }) {
  return <Link className={primary ? "button primary" : "button"} to={to}>{children}</Link>;
}
export function Confirm({ title, children, onCancel, onConfirm, busy, error }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="confirm-title" onCancel={event => {
    event.preventDefault();
    if (!busy) onCancel();
  }}>
    <h2 id="confirm-title">{title}</h2><p>{children}</p><Notice error={error} />
    <div className="actions"><button autoFocus onClick={onCancel} disabled={busy}>Cancel</button>
      <button className="danger" onClick={onConfirm} disabled={busy}>{busy ? "Removing…" : "Remove"}</button></div>
  </dialog>;
}
export function Status({ start, end }) {
  const [now] = useState(Date.now);
  const state = !start || !end ? "Unavailable" : Date.parse(end) <= now ? "Completed" : Date.parse(start) <= now ? "In progress" : "Upcoming";
  return <span className={`status ${state.toLowerCase().replaceAll(" ", "-")}`}>{state}</span>;
}
