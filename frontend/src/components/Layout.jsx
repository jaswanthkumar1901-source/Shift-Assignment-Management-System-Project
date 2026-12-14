import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/session";

const manager = [
  ["/manager", "Overview", "▦"], ["/manager/shifts", "Shifts", "▤"],
  ["/manager/assignments", "Assignments", "◇"], ["/manager/staff", "Staff directory", "♙"],
];
const staff = [["/staff", "My schedule", "▤"]];

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const close = () => { setOpen(false); document.getElementById("navigation-toggle")?.focus(); };
  return <div className="shell">
    <a className="skip" href="#main-content">Skip to content</a>
    <aside id="workspace-nav" className={open ? "sidebar open" : "sidebar"} onKeyDown={e => { if (e.key === "Escape" && open) close(); }}>
      <div className="brand"><span className="brand-mark" aria-hidden="true">▥</span> Shiftboard</div>
      <nav aria-label="Primary">
        {(user.role === "MANAGER" ? manager : staff).map(([to, label, icon]) => <NavLink end={to === "/manager"} key={to} to={to} onClick={() => setOpen(false)}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}
        <NavLink to="/profile" onClick={() => setOpen(false)}><span aria-hidden="true">◎</span>Profile</NavLink>
      </nav>
      <button className="signout" onClick={logout}>Sign out <span aria-hidden="true">↗</span></button>
    </aside>
    {open && <button className="scrim" aria-label="Close navigation" onClick={close} />}
    <div className="workspace">
      <header className="topbar">
        <button id="navigation-toggle" className="menu-toggle" aria-controls="workspace-nav" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close menu" : "Menu"}</button>
        <span>{user.role === "MANAGER" ? "Manager workspace" : "Staff workspace"}</span>
        <NavLink to="/profile" aria-label="Your profile" className="account">
          <span className="avatar" aria-hidden="true">{user.name?.trim().charAt(0).toUpperCase()}</span><span>{user.name}</span>
        </NavLink>
      </header>
      <main id="main-content" tabIndex={-1}><Outlet /></main>
    </div>
  </div>;
}
