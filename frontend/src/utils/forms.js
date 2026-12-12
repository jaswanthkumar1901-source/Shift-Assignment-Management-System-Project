export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
export const displayDate = value => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : "Unavailable";
const pad = value => String(value).padStart(2, "0");

export function localValue(value) {
  if (!value || !Number.isFinite(Date.parse(value))) return "";
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, "0")}`;
}

export function shiftPayload(form, original) {
  const shiftName = form.shiftName.trim();
  if (shiftName.length < 2 || shiftName.length > 100) throw new Error("Shift name must contain 2 to 100 characters.");
  const toIso = (value, field) => {
    const parts = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(value);
    const normalized = parts && `${parts[1]}:${parts[2] ?? "00"}.${(parts[3] ?? "").padEnd(3, "0")}`;
    if (original && normalized && normalized === localValue(original[field])) return original[field];
    const date = new Date(value);
    if (!normalized || !Number.isFinite(date.getTime()) || localValue(date.toISOString()) !== normalized) {
      throw new Error("Enter a valid start and end time in your local timezone.");
    }
    return date.toISOString();
  };
  const startTime = toIso(form.startTime, "startTime");
  const endTime = toIso(form.endTime, "endTime");
  if (Date.parse(endTime) <= Date.parse(startTime)) throw new Error("End time must be later than start time.");
  const payload = { shiftName, startTime, endTime };
  return original ? Object.fromEntries(Object.entries(payload).filter(([key, value]) => original[key] !== value)) : payload;
}

export function validateAuth({ name, email, password }, register) {
  if (register && (name.trim().length < 2 || name.trim().length > 100)) return "Name must contain 2 to 100 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || email.trim().length > 254) return "Enter a valid email address.";
  if (!password) return "Enter your password.";
  if (register && (password.length < 8 || password.length > 32 || new TextEncoder().encode(password).length > 72)) {
    return "Use 8 to 32 characters and at most 72 UTF-8 bytes for the password.";
  }
  return "";
}
