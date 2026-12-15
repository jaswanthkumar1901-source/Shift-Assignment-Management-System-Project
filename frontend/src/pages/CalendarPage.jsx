import { useCallback } from "react";
import { Heading, LoadState } from "../components/UI";
import WeeklyCalendar from "../components/WeeklyCalendar";
import { useAuth } from "../context/session";
import { useResource } from "../hooks/useResource";
import { assignmentApi } from "../services/scheduling";

export default function CalendarPage({ own = false }) {
  const { request } = useAuth();
  const resource = useResource(useCallback(signal => assignmentApi.list(request, signal, own), [request, own]));
  return <>
    <Heading title={own ? "My calendar" : "Staff calendar"} />
    <LoadState resource={resource}>{({ assignments }) => <WeeklyCalendar assignments={assignments} own={own} />}</LoadState>
  </>;
}
