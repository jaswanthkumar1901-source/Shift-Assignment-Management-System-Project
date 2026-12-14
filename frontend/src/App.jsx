import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import AuthProvider from "./context/AuthProvider";
import { useAuth } from "./context/session";
import Layout from "./components/Layout";
import { ActionLink, Heading } from "./components/UI";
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
  if (pending) 
    return <p role="status">Validating session…</p>;
  if (!user) 
    return <Navigate to="/login" replace />;
  if (role && user.role !== role) 
    return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

function Profile() {
  const { user, logout } = useAuth();
  return <><Heading title="Profile" /><section className="panel detail"><dl>
    <dt>Name</dt><dd>{user.name}</dd><dt>Email</dt><dd>{user.email}</dd><dt>Role</dt><dd>{user.role}</dd>
  </dl><button onClick={logout}>Sign out</button></section></>;
}
function RouteNotice({ forbidden = false }) {
  return <section className="panel"><Heading title={forbidden ? "Access denied" : "Page not found"}
    description={forbidden ? "Your account does not have access to this page." : "This page could not be found."}
    action={<ActionLink to="/">Go to workspace</ActionLink>} /></section>;
}
export function AppRoutes() {
  return <AuthProvider><Routes>
    <Route path="/" element={<Home />} />
    <Route path="/login" element={<AuthPage key="login" />} />
    <Route path="/register" element={<AuthPage key="register" register />} />
    <Route element={<Protected />}>
      <Route element={<Layout />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/forbidden" element={<RouteNotice forbidden />} />
        <Route element={<Protected role="MANAGER" />}>
          <Route path="/manager" element={<Overview />} />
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
          <Route path="/staff/assignments/:id" element={<AssignmentDetail own />} />
        </Route>
        <Route path="*" element={<RouteNotice />} />
      </Route>
    </Route>
  </Routes></AuthProvider>;
}
export default function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
