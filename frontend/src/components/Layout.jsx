import { useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import ProfileMenu from "./ProfileMenu";
import { ActionLink, Icon } from "./UI";
import { NavLink, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../context/session";

const manager = [
  ["/manager", "Overview", "overview"], ["/manager/shifts", "Shifts", "calendar"],
  ["/manager/assignments", "Assignments", "assignments"], ["/manager/calendar", "Calendar", "clock"],
  ["/manager/staff", "Staff directory", "people"],
];
const staff = [["/staff", "Dashboard", "overview"], ["/staff/calendar", "Calendar", "calendar"]];

export default function Layout() {
  const { user } = useAuth();
  const location = useLocation();
  const dashboard = user.role === "MANAGER" ? "/manager" : "/staff";
  const isSubpage = location.pathname.startsWith(dashboard + "/");

  const [open, setOpen] = useState(false);
  const navigation = useRef(null);
  useEffect(() => {
    if (open) navigation.current?.querySelector("a")?.focus();
  }, [open]);
  const close = () => { setOpen(false); document.getElementById("navigation-toggle")?.focus(); };
  return <div className="shell">
    <a className="skip" href="#main-content">Skip to content</a>
    <aside id="workspace-nav" className={open ? "sidebar open" : "sidebar"} onKeyDown={e => { if (e.key === "Escape" && open) close(); }}>
      <Brand />
      <nav aria-label="Primary" ref={navigation}>
        {(user.role === "MANAGER" ? manager : staff).map(([to, label, icon]) => <NavLink end={to === dashboard} key={to} to={to} onClick={() => setOpen(false)}><Icon name={icon} />{label}</NavLink>)}
      </nav>
    </aside>
    {open && <button className="scrim" aria-label="Close navigation" onClick={close} />}
    <div className="workspace">
      <header className="topbar">
        <button id="navigation-toggle" className="menu-toggle" aria-controls="workspace-nav" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close menu" : "Menu"}</button>
        <span className="workspace-label">{user.role === "MANAGER" ? "Manager workspace" : "Staff workspace"}</span>
        <details className="top-menu notification-menu">
          <summary aria-label="Notifications"><Icon name="bell" />{location.state?.message && <span className="notification-dot" />}</summary>
          <div className="menu-popover"><strong>Notifications</strong><p>{location.state?.message || "No new notifications."}</p></div>
        </details>
        <ProfileMenu />
      </header>
      <main id="main-content" tabIndex={-1}>
        {isSubpage && <div className="dashboard-return"><ActionLink to={dashboard}>← Back to Dashboard</ActionLink></div>}
        <Outlet />
      </main>
    </div>
  </div>;
}
