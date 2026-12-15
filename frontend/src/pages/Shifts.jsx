import { useCallback, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ActionLink, Confirm, Empty, Heading, LoadState, Notice, Search, Status } from "../components/UI";
import { useAuth } from "../context/session";
import { useResource } from "../hooks/useResource";
import { shiftApi } from "../services/scheduling";
import { displayDate, localShiftFields, shiftPayload, zone } from "../utils/forms";
import { ShiftDate, ShiftTime } from "../components/ShiftPickers";

const base = "/manager/shifts";

export function ShiftList() {
  const { request } = useAuth();
  const [search, setSearch] = useState("");
  const location = useLocation();
  const resource = useResource(useCallback(signal => shiftApi.list(request, signal), [request]));
  return <>
    <Heading title="Shifts" description={`Schedule and manage shifts · ${zone}`} action={<ActionLink to={base + "/new"} primary>New shift</ActionLink>} />
    <Notice success={location.state?.message} />
    <section className="panel"><Search label="Search shifts" value={search} onChange={setSearch} />
      <LoadState resource={resource}>{({ shifts }) => {
        const filtered = shifts.filter(shift => shift.shiftName.toLowerCase().includes(search.trim().toLowerCase()));
        return filtered.length ? <div className="table-scroll"><table><thead><tr><th>Shift</th><th>Starts</th><th>Ends</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{filtered.map(shift => <tr key={shift._id}><th scope="row"><Link to={`${base}/${shift._id}`}>{shift.shiftName}</Link></th>
            <td>{displayDate(shift.startTime)}</td><td>{displayDate(shift.endTime)}</td><td><Status start={shift.startTime} end={shift.endTime} /></td>
            <td><Link to={`${base}/${shift._id}/edit`} aria-label={`Edit ${shift.shiftName}`}>Edit</Link></td></tr>)}</tbody></table></div> :
          <Empty>{search ? "No shifts match your search." : "No shifts have been created."}</Empty>;
      }}</LoadState>
    </section>
  </>;
}

export function ShiftFields({ original, onSave }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const payload = shiftPayload(Object.fromEntries(new FormData(event.currentTarget)), original);
      if (!Object.keys(payload).length) throw new Error("Change at least one field before saving.");
      await onSave(payload);
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };
  const start = localShiftFields(original?.startTime);
  const end = localShiftFields(original?.endTime);
  return <form className="panel form" onSubmit={submit} noValidate>
    <Notice error={error} />
    <label>Shift name<input name="shiftName" defaultValue={original?.shiftName} required maxLength={100} /></label>
    <div className="form-grid">
      <ShiftDate name="startDate" label="Start date" initialValue={start.date} />
      <ShiftTime name="startTime" label="Start time" initialValue={start.time} />
      <ShiftDate name="endDate" label="End date" initialValue={end.date} />
      <ShiftTime name="endTime" label="End time" initialValue={end.time} />
    </div>
    <p className="muted">Times are entered in {zone}.</p>
    <div className="actions"><ActionLink to={original ? `${base}/${original._id}` : base}>Cancel</ActionLink>
      <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save shift"}</button></div>
  </form>;
}

export function ShiftEditor({ edit = false }) {
  const { id } = useParams();
  const { request } = useAuth();
  const navigate = useNavigate();
  const resource = useResource(useCallback(signal => edit ? shiftApi.get(request, id, signal) : null, [edit, id, request]));
  const save = async payload => {
    await shiftApi.save(request, payload, edit ? id : undefined);
    navigate(base, { state: { message: edit ? "Shift updated." : "Shift created." } });
  };
  return <><Heading title={edit ? "Edit shift" : "New shift"} />
    {edit ? <LoadState resource={resource}>{({ shift }) => <ShiftFields key={shift._id} original={shift} onSave={save} />}</LoadState> : <ShiftFields onSave={save} />}</>;
}

export function ShiftDetail() {
  const { id } = useParams();
  const { request } = useAuth();
  const navigate = useNavigate();
  const resource = useResource(useCallback(signal => shiftApi.get(request, id, signal), [request, id]));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const remove = async () => {
    setBusy(true); setError(null);
    try {
      await shiftApi.remove(request, id);
      navigate(base, { state: { message: "Shift deleted." } });
    } catch (failure) { setError(failure); }
    finally { setBusy(false); }
  };
  return <LoadState resource={resource}>{({ shift }) => <>
    <Heading title={shift.shiftName} description={zone} action={<ActionLink to={base}>Back to shifts</ActionLink>} />
    <section className="panel detail">
      <Status start={shift.startTime} end={shift.endTime} />
      <dl><dt>Start time</dt><dd>{displayDate(shift.startTime)}</dd><dt>End time</dt><dd>{displayDate(shift.endTime)}</dd></dl>
      <div className="actions"><ActionLink to={`${base}/${id}/edit`}>Edit shift</ActionLink>
        <button className="danger" onClick={() => { setError(null); setConfirm(true); }}>Delete shift</button></div>
    </section>
    {confirm && <Confirm title="Delete this shift?" busy={busy} error={error} onCancel={() => setConfirm(false)} onConfirm={remove}>Only unassigned shifts can be deleted. This action is permanent.</Confirm>}
  </>}</LoadState>;
}
