import { useEffect, useRef } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/session";
import { useTheme } from "../context/theme";
import { Icon } from "./UI";

const themes = [["light", "Light"], ["dark", "Dark"], ["system", "System"]];

export default function ProfileMenu() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const menu = useRef(null);
  const trigger = useRef(null);
  const appearance = useRef(null);

  useEffect(() => {
    const disclosure = menu.current;
    const dismissOutside = event => {
      if (disclosure.open && !disclosure.contains(event.target)) {
        disclosure.open = false;
        appearance.current.open = false;
      }
    };
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);

  const close = () => {
    menu.current.open = false;
    appearance.current.open = false;
    trigger.current.focus();
  };
  const initial = user.name.trim().charAt(0).toUpperCase();

  return <details className="top-menu profile-menu" ref={menu}
    onToggle={event => {
      if (event.target === event.currentTarget && !event.currentTarget.open) {
        appearance.current.open = false;
      }
    }}
    onKeyDown={event => {
      if (event.key === "Escape" && menu.current.open) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }}
    onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
        event.currentTarget.open = false;
        appearance.current.open = false;
      }
    }}>
    <summary aria-label="Account menu" className="account" ref={trigger} onClick={() => { if (menu.current.open) appearance.current.open = false; }}>
      <span className="avatar" aria-hidden="true">{initial}</span>
      <span className="account-name">{user.name}</span>
    </summary>
    <div className="menu-popover profile-popover">
      <div className="profile-identity">
        <span className="avatar" aria-hidden="true">{initial}</span>
        <div><strong>{user.name}</strong><span>{user.role === "MANAGER" ? "Manager" : "Staff"}</span></div>
      </div>
      <NavLink to="/profile" onClick={close}><Icon name="profile" />Your profile</NavLink>
      <NavLink to="/settings" onClick={close}><Icon name="settings" />Account settings</NavLink>
      <details className="profile-appearance" ref={appearance}>
        <summary><Icon name="palette" />Appearance<span className="appearance-chevron"><Icon name="chevron" /></span></summary>
        <fieldset aria-label="Color theme">
          {themes.map(([value, label]) => <label key={value} className={theme === value ? "theme-selected" : undefined}>
            <input type="radio" name="profile-theme" value={value} checked={theme === value}
              onChange={() => setTheme(value)} />
            <span>{label}</span>
          </label>)}
        </fieldset>
      </details>
      <button type="button" className="profile-signout" onClick={logout}><Icon name="exit" />Sign out</button>
    </div>
  </details>;
}
