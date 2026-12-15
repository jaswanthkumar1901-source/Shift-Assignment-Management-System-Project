import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import ThemeProvider from "./context/ThemeProvider";
import AccountSettings from "./pages/AccountSettings";
import CalendarPage from "./pages/CalendarPage";
import { useAuth } from "./context/session";
import Layout from "./components/Layout";
import { WorkspaceLoading } from "./components/Brand";
import { ActionLink, Heading, Notice } from "./components/UI";
import StaffPicker from "./components/StaffPicker";
import AuthPage from "./pages/AuthPage";
import Overview from "./pages/Overview";
import { ShiftDetail, ShiftEditor, ShiftList } from "./pages/Shifts";
import { AssignmentDetail, AssignmentList, CreateAssignment } from "./pages/Assignments";
import "./App.css";

function Home() {
  const { user } = useAuth();
  return <Navigate replace to={!user ? "/login" : user.role === "MANAGER" ? "/manager" : "/staff"} />;
}
function Protected({ role }) {
  const { user, pending } = useAuth();
  const location = useLocation();
  if (pending) return <WorkspaceLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (role && user.role !== role) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

function Profile() {
  const { user } = useAuth();
  return <><Heading title="Profile" /><section className="panel detail"><dl>
    <dt>Name</dt><dd>{user.name}</dd><dt>Email</dt><dd>{user.email}</dd><dt>Phone</dt><dd>{user.phone || "Not provided"}</dd><dt>Role</dt><dd>{user.role}</dd>
  </dl></section></>;
}
function RouteNotice({ forbidden = false }) {
  return <section className="panel"><Heading title={forbidden ? "Access denied" : "Page not found"}
    description={forbidden ? "Your account does not have access to this page." : "This page could not be found."}
    action={<ActionLink to="/">Go to workspace</ActionLink>} /></section>;
}
function SessionRoutes() {
  const { restoration, retryRestoration, logout } = useAuth();
  if (restoration) {
    if (!restoration.error) return <WorkspaceLoading />;
    return <main className="panel detail">
      <Heading title="Unable to restore your session" description="Your saved session is still available. Retry when the service is reachable." />
      <Notice error={restoration.error} />
      <div className="actions">
        <button type="button" className="primary" onClick={retryRestoration}>Try again</button>
        <button type="button" onClick={logout}>Sign out</button>
      </div>
    </main>;
  }

  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/dashboard" element={<Home />} />
    <Route path="/login" element={<AuthPage key="login" />} />
    <Route path="/register" element={<AuthPage key="register" register />} />
    <Route element={<Protected />}>
      <Route element={<Layout />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<AccountSettings />} />
        <Route path="/forbidden" element={<RouteNotice forbidden />} />
        <Route element={<Protected role="MANAGER" />}>
          <Route path="/manager" element={<Overview />} />
          <Route path="/manager/calendar" element={<CalendarPage />} />
          <Route path="/manager/shifts" element={<ShiftList />} />
          <Route path="/manager/shifts/new" element={<ShiftEditor key="create" />} />
          <Route path="/manager/shifts/:id" element={<ShiftDetail />} />
          <Route path="/manager/shifts/:id/edit" element={<ShiftEditor key="edit" edit />} />
          <Route path="/manager/assignments" element={<AssignmentList />} />
          <Route path="/manager/assignments/new" element={<CreateAssignment />} />
          <Route path="/manager/assignments/:id" element={<AssignmentDetail />} />
          <Route path="/manager/staff" element={<><Heading title="Staff directory" /><div className="panel"><StaffPicker /></div></>} />
        </Route>
        <Route element={<Protected role="STAFF" />}>
          <Route path="/staff" element={<AssignmentList own />} />
          <Route path="/staff/calendar" element={<CalendarPage own />} />
          <Route path="/staff/assignments/:id" element={<AssignmentDetail own />} />
        </Route>
        <Route path="*" element={<RouteNotice />} />
      </Route>
    </Route>
  </Routes>;
}
export function AppRoutes() {
  return <AuthProvider><SessionRoutes /></AuthProvider>;
}
export default function App() {
  return <ThemeProvider><BrowserRouter><AppRoutes /></BrowserRouter></ThemeProvider>;
}
