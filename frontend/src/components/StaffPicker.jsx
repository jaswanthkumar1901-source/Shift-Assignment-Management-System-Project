import { useEffect, useState } from "react";
import { useAuth } from "../context/session";
import { staffPath } from "../services/api";
import { Empty, Notice, Search } from "./UI";

export default function StaffPicker({ selected, onSelect }) {
  const { request } = useAuth();
  const [lookup, setLookup] = useState({ search: "", after: null });
  const [page, setPage] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(async () => {
      try {
        const data = await request(staffPath(lookup.search, 20, lookup.after), { signal: controller.signal });
        if (!controller.signal.aborted) setPage({ lookup, data });
      } catch (error) {
        if (!controller.signal.aborted) setPage({ lookup, error });
      }
    }, 300);
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [request, lookup]);
  const current = page?.lookup === lookup ? page : null;
  return <section className="picker" aria-label="Staff lookup">
    <Search label="Search staff by name" maxLength={100} value={lookup.search} onChange={search => setLookup({ search, after: null })} />
    {selected && <p className="selected">Selected: <strong>{selected.name}</strong></p>}
    {!current ? <p role="status">Loading staff…</p> : current.error ? <Notice error={current.error} retry={() => setLookup({ ...lookup })} /> :
      current.data.staff.length === 0 ? <Empty>No matching staff members.</Empty> :
        <ul className="picker-list">{current.data.staff.map(person => <li key={person._id}>{onSelect ?
          <button type="button" aria-pressed={selected?._id === person._id} onClick={() => onSelect(person)}>{person.name}</button> :
          <span>{person.name}</span>}</li>)}</ul>}
    <div className="actions">
      {lookup.after && <button type="button" onClick={() => setLookup({ ...lookup, after: null })}>First page</button>}
      {current?.data?.nextCursor && <button type="button" onClick={() => setLookup({ ...lookup, after: current.data.nextCursor })}>Next page</button>}
    </div>
  </section>;
}
