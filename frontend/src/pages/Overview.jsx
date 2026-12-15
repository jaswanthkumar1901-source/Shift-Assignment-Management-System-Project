import { useCallback, useState } from "react";
import { ActionLink, Heading, LoadState, Summary } from "../components/UI";
import { useAuth } from "../context/session";
import { useResource } from "../hooks/useResource";
import { assignmentApi, shiftApi } from "../services/scheduling";
import { AssignmentTable } from "./Assignments";
import WeeklyCalendar from "../components/WeeklyCalendar";

export default function Overview() {
  const { request, user } = useAuth();
  const [now] = useState(Date.now);
  const resource = useResource(useCallback(signal => Promise.all([
    shiftApi.list(request, signal), assignmentApi.list(request, signal),
  ]), [request]));
  return <>
    <Heading title="Schedule overview" description={`Welcome, ${user.name}.`} action={<div className="actions"><ActionLink to="/manager/assignments/new">Assign staff</ActionLink><ActionLink to="/manager/shifts/new" primary>New shift</ActionLink></div>} />
    <LoadState resource={resource} dashboard>{([{ shifts }, { assignments }]) => <>
      <Summary items={[
        ["Total shifts", shifts.length, "calendar"],
        ["Upcoming shifts", shifts.filter(shift => Date.parse(shift.startTime) > now).length, "clock"],
        ["Assignments", assignments.length, "assignments"],
        ["Assigned staff", new Set(assignments.map(row => row.staffId?._id).filter(Boolean)).size, "people"],
      ]} />
      <WeeklyCalendar assignments={assignments} />
      <section className="panel"><div className="panel-heading"><h2>Recent assignments</h2><ActionLink to="/manager/assignments">View all</ActionLink></div>
        <AssignmentTable rows={assignments.slice(0, 5)} />
      </section>
    </>}</LoadState>
  </>;
}
