import { useEffect, useId, useRef, useState } from "react";
import { addDays, mondayOf } from "../utils/calendar";
import { formatLocalDate, pad, parseLocalDate } from "../utils/forms";
import { Icon } from "./UI";

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });
const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function PickerDialog({ title, onClose, children }) {
  const id = useId();
  const dialog = useRef(null);
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    return () => modal.close();
  }, []);
  return <dialog ref={dialog} className="shift-picker" aria-labelledby={id}
    onKeyDown={event => {
      if (event.key === "Enter" && event.target.tagName === "INPUT") event.preventDefault();
    }}
    onCancel={event => {
      event.preventDefault();
      onClose();
    }}>
    <h2 id={id}>{title}</h2>
    {children}
  </dialog>;
}

function moveMonth(date, delta) {
  const next = new Date(date);
  const day = next.getDate();
  next.setDate(1);
  next.setMonth(next.getMonth() + delta);
  const last = new Date(next);
  last.setMonth(last.getMonth() + 1, 0);
  next.setDate(Math.min(day, last.getDate()));
  return next;
}

function CalendarDialog({ label, value, onPick, onClose }) {
  const [active, setActive] = useState(() => parseLocalDate(value) || new Date());
  const focusDay = useRef(false);
  const activeCell = useRef(null);
  useEffect(() => {
    if (focusDay.current) activeCell.current?.focus();
    focusDay.current = false;
  }, [active]);
  const first = new Date(active);
  first.setDate(1);
  const start = mondayOf(first);
  const days = Array.from({ length: 42 }, (_, index) => addDays(start, index));

  const handleKey = event => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let next;
    if (Object.hasOwn(moves, event.key)) next = addDays(active, moves[event.key]);
    if (event.key === "Home") next = mondayOf(active);
    if (event.key === "End") next = addDays(mondayOf(active), 6);
    if (event.key === "PageUp" || event.key === "PageDown") {
      next = moveMonth(active, event.key === "PageUp" ? -1 : 1);
    }
    if (next) {
      event.preventDefault();
      focusDay.current = true;
      setActive(next);
    }
  };

  return <PickerDialog title={"Choose " + label.toLowerCase()} onClose={onClose}>
    <div className="calendar-month">
      <button type="button" aria-label="Previous month" onClick={() => setActive(moveMonth(active, -1))}>‹</button>
      <strong aria-live="polite">{monthFormat.format(active)}</strong>
      <button type="button" aria-label="Next month" onClick={() => setActive(moveMonth(active, 1))}>›</button>
    </div>
    <div className="picker-calendar" aria-label="Calendar days">
      {weekdays.map(day => <span key={day} aria-hidden="true">{day}</span>)}
      {days.map(day => {
        const date = formatLocalDate(day);
        const current = date === formatLocalDate(active);
        return <button key={date} type="button" ref={current ? activeCell : null} tabIndex={current ? 0 : -1}
          autoFocus={current} className={day.getMonth() !== active.getMonth() ? "outside-month" : undefined}
          aria-label={fullDateFormat.format(day)} aria-pressed={date === value}
          onKeyDown={handleKey} onClick={() => onPick(date)}>{day.getDate()}</button>;
      })}
    </div>
    <div className="actions"><button type="button" onClick={onClose}>Cancel</button></div>
  </PickerDialog>;
}

export function ShiftDate({ name, label, initialValue }) {
  const id = useId();
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="shift-input">
      <input id={id} name={name} placeholder="DD/MM/YYYY" maxLength={10} value={value}
        onChange={event => setValue(event.target.value)} required />
      <button type="button" aria-label={"Open " + label.toLowerCase() + " calendar"} aria-haspopup="dialog"
        onClick={() => setOpen(true)}><Icon name="calendar" /></button>
    </div>
    {open && <CalendarDialog label={label} value={value} onClose={() => setOpen(false)}
      onPick={date => { setValue(date); setOpen(false); }} />}
  </div>;
}

const hours = Array.from({ length: 24 }, (_, index) => index);
const minutes = Array.from({ length: 12 }, (_, index) => index * 5);
const validNumber = (number, max) => /^\d{1,2}$/.test(number) && Number(number) <= max;
const point = (index, radius) => {
  const angle = index * Math.PI / 6;
  return { x: 50 + Math.sin(angle) * radius, y: 50 - Math.cos(angle) * radius };
};
const hourRadius = hour => hour === 0 || hour > 12 ? 25 : 40;

function ClockDialog({ label, value, onPick, onClose }) {
  const [hour, setHour] = useState(value ? value.slice(0, 2) : "09");
  const [minute, setMinute] = useState(value ? value.slice(3) : "00");
  const [stage, setStage] = useState("hour");
  const minuteMode = stage === "minute";
  const hand = minuteMode ? point(Number(minute) / 5 || 0, 40) : point(Number(hour) || 0, hourRadius(Number(hour)));
  const choose = event => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left - rect.width / 2) / rect.width * 100;
    const y = (event.clientY - rect.top - rect.height / 2) / rect.height * 100;
    const distance = Math.hypot(x, y);
    if (distance < 12 || distance > 49) return;
    const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    if (minuteMode) {
      setMinute(pad(Math.round(turn * 60) % 60));
    } else {
      const tick = Math.round(turn * 12) % 12;
      setHour(pad(distance < 32 ? (tick === 0 ? 0 : tick + 12) : (tick || 12)));
      setStage("minute");
    }
  };
  const valid = validNumber(hour, 23) && validNumber(minute, 59);
  return <PickerDialog title={"Choose " + label.toLowerCase()} onClose={onClose}>
    <div className="clock-fields">
      <label>Hour<input type="number" min={0} max={23} value={hour} onFocus={() => setStage("hour")}
        onChange={event => setHour(event.target.value)} /></label>
      <label>Minute<input type="number" min={0} max={59} value={minute} onFocus={() => setStage("minute")}
        onChange={event => setMinute(event.target.value)} /></label>
    </div>
    <p className="muted" aria-live="polite">{minuteMode ? "Select minute" : "Select hour"} · 24-hour clock</p>
    <div className="clock-face" aria-hidden="true" onClick={choose}>
      <svg viewBox="0 0 100 100">
        <line x1="50" y1="50" x2={hand.x} y2={hand.y} />
        <circle cx={hand.x} cy={hand.y} r="5" className="clock-tip" />
        <circle cx="50" cy="50" r="1.4" />
      </svg>
      {(minuteMode ? minutes : hours).map(number => {
        const position = minuteMode ? point(number / 5, 40) : point(number, hourRadius(number));
        const selected = number === Number(minuteMode ? minute : hour);
        return <span className={selected ? "clock-selected" : undefined} key={number}
          style={{ left: position.x + "%", top: position.y + "%" }}>{pad(number)}</span>;
      })}
    </div>
    <div className="actions">
      <button type="button" onClick={onClose}>Cancel</button>
      <button className="primary" type="button" disabled={!valid} onClick={() => onPick(pad(Number(hour)) + ":" + pad(Number(minute)))}>OK</button>
    </div>
  </PickerDialog>;
}

export function ShiftTime({ name, label, initialValue }) {
  const [value, setValue] = useState(initialValue);
  const [open, setOpen] = useState(false);
  return <div>
    <span className="shift-label">{label}</span>
    <input type="hidden" name={name} value={value} />
    <button className="shift-time" type="button" aria-haspopup="dialog" aria-label={label + ": " + (value || "choose time")}
      onClick={() => setOpen(true)}><span>{value || "HH:MM"}</span><Icon name="clock" /></button>
    {open && <ClockDialog label={label} value={value} onClose={() => setOpen(false)}
      onPick={time => { setValue(time); setOpen(false); }} />}
  </div>;
}
