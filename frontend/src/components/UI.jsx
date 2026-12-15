import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const iconPaths = {
  palette: "M12 3a9 9 0 0 0 0 18h1a2 2 0 0 0 1.4-3.4 1 1 0 0 1 .7-1.7H17a4 4 0 0 0 4-4 9 9 0 0 0-9-9Z M7.5 11h.01 M10 7.5h.01 M14 7.5h.01 M17 11h.01",
  chevron: "m9 6 6 6-6 6",
  overview: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  calendar: "M3 6h18v15H3z M7 3v6 M17 3v6 M3 11h18",
  assignments: "M7 5H4v16h16V5h-3 M8 3h8v4H8z M8 12l2 2 5-5 M8 17h8",
  people: "M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M21 20v-2a4 4 0 0 0-3-4 M13 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M17 4a3 3 0 0 1 0 6",
  profile: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  exit: "M10 17l5-5-5-5 M15 12H3 M14 4h7v16h-7",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2",
  alert: "M12 7v6 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  check: "M5 12l4 4L19 6",
  settings: "M4 7h16 M4 12h16 M4 17h16 M8 5v4 M16 10v4 M10 15v4",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 3 7 3 8H3c0-1 3-2 3-8 M10 21h4",
};

export function Icon({ name }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={iconPaths[name]} />
  </svg>;
}

export function Summary({ items, label = "Scheduling totals" }) {
  return <section className="stats" aria-label={label}>
    {items.map(([name, count, icon]) => <div className="stat" key={name}>
      <div className="stat-icon"><Icon name={icon} /></div>
      <strong>{count}</strong><span>{name}</span>
    </div>)}
  </section>;
}

export function Heading({ title, description, action }) {
  return <div className="heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>;
}
export function Notice({ error, success, retry }) {
  if (!error && !success) return null;
  return <div className={error ? "notice error" : "notice success"} role={error ? "alert" : "status"}>
    <div className="notice-message"><Icon name={error ? "alert" : "check"} /><span>{error?.message || success}</span></div>
    {retry && <button type="button" onClick={retry}>Try again</button>}
  </div>;
}
export function LoadState({ resource, children, dashboard = false }) {
  if (resource.loading) return <div className="skeleton" role="status" aria-label="Loading schedule">
    {dashboard && <div className="skeleton-stats" aria-hidden="true"><i /><i /><i /><i /></div>}
    <div className="skeleton-rows" aria-hidden="true"><i /><i /><i /><i /></div>
  </div>;
  if (resource.error) return <Notice error={resource.error} retry={resource.reload} />;
  return children(resource.data);
}
export function Empty({ children }) {
  return <div className="empty"><span className="empty-icon"><Icon name="calendar" /></span><p>{children}</p></div>;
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
