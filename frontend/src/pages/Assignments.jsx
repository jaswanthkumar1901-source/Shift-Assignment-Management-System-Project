import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ActionLink, Confirm, Empty, Heading, LoadState, Notice, Search, Status, Summary } from "../components/UI";
import StaffPicker from "../components/StaffPicker";
import WeeklyCalendar from "../components/WeeklyCalendar";
import { useAuth } from "../context/session";
import { useResource } from "../hooks/useResource";
import { assignmentApi, shiftApi } from "../services/scheduling";
import { displayDate, zone } from "../utils/forms";

const base = "/manager/assignments";

export function AssignmentTable({ rows, own = false, empty = "No assignments yet." }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  const unique = [...new Map(rows.map(row => [row._id, row])).values()];
  return <div className="table-scroll"><table><thead><tr><th>Shift</th>{!own && <th>Staff member</th>}<th>Starts</th><th>Ends</th><th>Status</th></tr></thead>
    <tbody>{unique.map(row => <tr key={row._id}>
      <th scope="row"><Link to={`${own ? "/staff/assignments" : base}/${row._id}`}>{row.shiftId?.shiftName ?? "Unavailable shift"}</Link></th>
      {!own && <td>{row.staffId?.name ?? "Unavailable"}</td>}
      <td>{displayDate(row.shiftId?.startTime)}</td><td>{displayDate(row.shiftId?.endTime)}</td>
      <td><Status start={row.shiftId?.startTime} end={row.shiftId?.endTime} /></td>
    </tr>)}</tbody></table></div>;
}

export function AssignmentList({ own = false }) {
  const { request, user } = useAuth();
  const resource = useResource(useCallback(signal => assignmentApi.list(request, signal, own), [request, own]));
  const [search, setSearch] = useState("");
  const [upcoming, setUpcoming] = useState(false);
  const [now] = useState(Date.now);
  const location = useLocation();
  return <>
    <Heading title={own ? "My schedule" : "Assignments"}
      description={own ? `Welcome, ${user.name}. Schedule times are shown in ${zone}.` : `Staff schedules · ${zone}`}
      action={!own && <ActionLink to={base + "/new"} primary>New assignment</ActionLink>} />
    <Notice success={location.state?.message} />
    <section className="panel">
      <div className="filters"><Search label={own ? "Search shifts" : "Search staff or shifts"} value={search} onChange={setSearch} />
        <label>Schedule<select value={upcoming ? "upcoming" : "all"} onChange={event => setUpcoming(event.target.value === "upcoming")}><option value="all">All assignments</option><option value="upcoming">Upcoming only</option></select></label>
      </div>
      <LoadState resource={resource}>{({ assignments }) => {
        const query = search.trim().toLowerCase();
        const rows = assignments.filter(row => {
          const match = [row.shiftId?.shiftName, own ? null : row.staffId?.name].some(name => name?.toLowerCase().includes(query));
          return (!query || match) && (!upcoming || Date.parse(row.shiftId?.startTime) > now);
        });
        if (own) rows.sort((a, b) => (Date.parse(a.shiftId?.startTime) || 0) - (Date.parse(b.shiftId?.startTime) || 0));
        return <>
          {own && <Summary label="My schedule totals" items={[
            ["Assigned shifts", assignments.length, "calendar"],
            ["Upcoming", assignments.filter(row => Date.parse(row.shiftId?.startTime) > now).length, "clock"],
            ["Completed", assignments.filter(row => Date.parse(row.shiftId?.endTime) <= now).length, "check"],
          ]} />}
          {own && <WeeklyCalendar assignments={assignments} own />}
          <AssignmentTable rows={rows} own={own} empty={search || upcoming ? "No assignments match these filters." : "No assignments yet."} />
        </>;
      }}</LoadState>
    </section>
  </>;
}

export function CreateAssignment() {
  const { request } = useAuth();
  const navigate = useNavigate();
  const resource = useResource(useCallback(signal => shiftApi.list(request, signal), [request]));
  const [person, setPerson] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    const shiftId = new FormData(event.currentTarget).get("shiftId");
    setError(null);
    if (!person || !shiftId) { setError(new Error("Select a staff member and a shift.")); return; }
    setBusy(true);
    try {
      await assignmentApi.create(request, { staffId: person._id, shiftId });
      navigate(base, { state: { message: "Staff member assigned." } });
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };
  return <><Heading title="New assignment" description="Select a staff member and a shift." />
    <form className="panel form" onSubmit={submit} noValidate>
      <Notice error={error} />
      <StaffPicker selected={person} onSelect={setPerson} />
      <LoadState resource={resource}>{({ shifts }) => shifts.length ? <label>Shift<select name="shiftId" defaultValue="" required>
        <option value="">Select a shift</option>{shifts.map(shift => <option key={shift._id} value={shift._id}>{shift.shiftName} · {displayDate(shift.startTime)}</option>)}
      </select></label> : <Empty>No shifts available. Create a shift first.</Empty>}</LoadState>
      <div className="actions"><ActionLink to={base}>Cancel</ActionLink><button className="primary" disabled={busy}>{busy ? "Assigning…" : "Assign staff"}</button></div>
    </form>
  </>;
}

export function AssignmentDetail({ own = false }) {
  const { id } = useParams();
  const { request } = useAuth();
  const navigate = useNavigate();
  const resource = useResource(useCallback(async signal => {
    if (!own) return (await assignmentApi.get(request, id, signal)).assignment;
    const { assignments } = await assignmentApi.list(request, signal, true);
    return assignments.find(row => row._id === id);
  }, [request, own, id]));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const remove = async () => {
    setBusy(true); setError(null);
    try {
      await assignmentApi.remove(request, id);
      navigate(base, { state: { message: "Assignment removed." } });
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };
  return <>
    <Heading title="Assignment details" description={zone} action={<ActionLink to={own ? "/staff" : base}>Back to {own ? "schedule" : "assignments"}</ActionLink>} />
    <LoadState resource={resource}>{row => row ? <section className="panel detail">
      <h2>{row.shiftId?.shiftName ?? "Unavailable shift"}</h2><Status start={row.shiftId?.startTime} end={row.shiftId?.endTime} />
      <dl>{!own && <><dt>Staff member</dt><dd>{row.staffId?.name ?? "Unavailable"}</dd></>}
        <dt>Start time</dt><dd>{displayDate(row.shiftId?.startTime)}</dd><dt>End time</dt><dd>{displayDate(row.shiftId?.endTime)}</dd></dl>
      {!own && <button className="danger" onClick={() => { setError(null); setConfirm(true); }}>Remove assignment</button>}
    </section> : <Empty>This assignment is unavailable in your schedule.</Empty>}</LoadState>
    {confirm && <Confirm title="Remove this assignment?" busy={busy} error={error} onCancel={() => setConfirm(false)} onConfirm={remove}>The staff member will be removed from this shift.</Confirm>}
  </>;
}
