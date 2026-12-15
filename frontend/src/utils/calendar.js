export function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function mondayOf(date) {
  const local = new Date(date);
  local.setHours(0, 0, 0, 0);
  return addDays(local, -((local.getDay() + 6) % 7));
}

export function daySegment(shift, day) {
  const start = Date.parse(shift?.startTime);
  const end = Date.parse(shift?.endTime);
  const next = +addDays(day, 1);
  if (!(end > start && start < next && end > +day)) return null;
  return {
    start: Math.max(start, +day),
    end: Math.min(end, next),
    fromPrevious: start < +day,
    endsAtBoundary: end >= next,
  };
}
