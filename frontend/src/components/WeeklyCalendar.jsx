import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Empty, Search } from "./UI";
import { addDays, daySegment, mondayOf } from "../utils/calendar";
import { zone } from "../utils/forms";

const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export default function WeeklyCalendar({ assignments, own = false }) {
  const titleId = useId();
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const [filter, setFilter] = useState("");
  const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const endOfWeek = +addDays(week, 7);
  const rows = new Map();
  const seen = new Set();
  for (const assignment of assignments) {
    const shift = assignment.shiftId;
    const person = assignment.staffId;
    if (!shift?._id || !person?._id) continue;
    const pair = `${person._id}:${shift._id}`;
    if (seen.has(pair)) continue;
    seen.add(pair);
    if (!(Date.parse(shift.startTime) < endOfWeek && Date.parse(shift.endTime) > +week)) continue;
    if (!rows.has(person._id)) rows.set(person._id, { id: person._id, name: person.name, items: [] });
    rows.get(person._id).items.push(assignment);
  }
  const visible = [...rows.values()].filter(row => row.name.toLowerCase().includes(filter.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  const weekText = `${date.format(days[0])} – ${date.format(days[6])}`;

  return <section className="panel weekly-calendar" aria-labelledby={titleId}>
    <div className="panel-heading"><div><h2 id={titleId}>Weekly calendar</h2><p className="muted" aria-live="polite">{weekText} · {zone}</p></div>
      <div className="actions">
        <button type="button" onClick={() => setWeek(previous => addDays(previous, -7))}>Previous week</button>
        <button type="button" onClick={() => setWeek(mondayOf(new Date()))}>Today</button>
        <button type="button" onClick={() => setWeek(previous => addDays(previous, 7))}>Next week</button>
      </div>
    </div>
    {!own && <Search label="Filter staff" value={filter} onChange={setFilter} />}
    {visible.length ? <div className="table-scroll calendar-scroll" tabIndex={0} role="region" aria-label="Weekly roster">
      <table className="calendar-grid">
        <thead><tr><th scope="col">{own ? "Schedule" : "Staff"}</th>
          {days.map(day => <th scope="col" key={+day}>{weekday.format(day)}</th>)}</tr></thead>
        <tbody>{visible.map(row => <tr key={row.id}>
          <th scope="row">{own ? "My shifts" : row.name}</th>
          {days.map(day => <td key={+day}>
            {row.items.map(item => ({ item, segment: daySegment(item.shiftId, day) }))
              .filter(({ segment }) => segment)
              .sort((a, b) => a.segment.start - b.segment.start)
              .map(({ item, segment }) => <Link
                className={`calendar-shift tone-${[...item.shiftId._id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 3}`}
                to={`${own ? "/staff" : "/manager"}/assignments/${item._id}`} key={item._id}>
                <strong>{item.shiftId.shiftName}</strong>
                <span>{segment.fromPrevious ? "Continues · " : ""}{time.format(segment.start)}–{segment.endsAtBoundary ? "24:00" : time.format(segment.end)}</span>
              </Link>)}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div> : <Empty>{filter ? "No matching staff scheduled this week." : "No shifts assigned this week."}</Empty>}
  </section>;
}
