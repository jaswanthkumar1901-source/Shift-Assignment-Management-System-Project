export const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
export const displayDate = value => value && Number.isFinite(Date.parse(value)) ? dateFormat.format(new Date(value)) : "Unavailable";
export const pad = value => String(value).padStart(2, "0");

export function formatLocalDate(date) {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${String(date.getFullYear()).padStart(4, "0")}`;
}

export function parseLocalDate(value) {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!parts || Number(parts[3]) === 0) return null;
  const date = new Date(0);
  date.setFullYear(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]));
  date.setHours(12, 0, 0, 0);
  return formatLocalDate(date) === value ? date : null;
}

export function localShiftFields(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(+date)) return { date: "", time: "" };
  return { date: formatLocalDate(date), time: `${pad(date.getHours())}:${pad(date.getMinutes())}` };
}

export function shiftPayload(form, original) {
  const shiftName = form.shiftName.trim();
  if (shiftName.length < 2 || shiftName.length > 100) throw new Error("Shift name must contain 2 to 100 characters.");
  const toIso = (field, label) => {
    const dateText = form[`${field}Date`].trim();
    const time = form[`${field}Time`];
    const date = parseLocalDate(dateText);
    if (!date) throw new Error(`Enter a valid ${label} date in DD/MM/YYYY format.`);
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error(`Choose a valid ${label} time.`);
    const stored = original?.[`${field}Time`];
    const prior = localShiftFields(stored);
    if (prior.date === dateText && prior.time === time) return stored;
    const [hour, minute] = time.split(":").map(Number);
    date.setHours(hour, minute, 0, 0);
    const actual = localShiftFields(date);
    if (actual.date !== dateText || actual.time !== time) {
      throw new Error(`The ${label} time does not exist in your local timezone on this date.`);
    }
    return date.toISOString();
  };
  const startTime = toIso("start", "start");
  const endTime = toIso("end", "end");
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
