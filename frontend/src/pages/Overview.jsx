import { useCallback, useState } from "react";
import { ActionLink, Heading, LoadState } from "../components/UI";
import { useAuth } from "../context/session";
import { useResource } from "../hooks/useResource";
import { assignmentApi, shiftApi } from "../services/scheduling";
import { AssignmentTable } from "./Assignments";

export default function Overview() {
  const { request, user } = useAuth();
  const [now] = useState(Date.now);
  const resource = useResource(useCallback(signal => Promise.all([
    shiftApi.list(request, signal), assignmentApi.list(request, signal),
  ]), [request]));
  return <>
    <Heading title="Schedule overview" description={`Welcome, ${user.name}.`} action={<ActionLink to="/manager/shifts/new" primary>New shift</ActionLink>} />
    <LoadState resource={resource}>{([{ shifts }, { assignments }]) => <>
      <section className="stats" aria-label="Scheduling totals">
        {[
          ["Total shifts", shifts.length], ["Upcoming shifts", shifts.filter(shift => Date.parse(shift.startTime) > now).length],
          ["Assignments", assignments.length], ["Assigned staff", new Set(assignments.map(row => row.staffId?._id).filter(Boolean)).size],
        ].map(([label, count]) => <div className="stat" key={label}><span>{label}</span><strong>{count}</strong></div>)}
      </section>
      <section className="panel"><div className="panel-heading"><h2>Recent assignments</h2><ActionLink to="/manager/assignments">View all</ActionLink></div>
        <AssignmentTable rows={assignments.slice(0, 5)} />
      </section>
    </>}</LoadState>
  </>;
}
