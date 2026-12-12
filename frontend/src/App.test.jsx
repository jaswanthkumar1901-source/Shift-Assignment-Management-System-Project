// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter } from "react-router-dom";
import { AppRoutes } from "./App";
import { apiRequest, authApi } from "./services/api";
import { shiftPayload, localValue } from "./utils/forms";

const manager = { _id: "manager", name: "Casey Manager", role: "MANAGER", email: "manager@example.test" };
const staff = { _id: "staff", name: "Alex Staff", role: "STAFF", email: "staff@example.test" };
const shift = { _id: "shift", shiftName: "Morning shift", startTime: "2030-01-02T09:00:00.123Z", endTime: "2030-01-02T12:00:00.000Z" };
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json", ...headers },
});
let fetchMock;
beforeEach(() => { fetchMock = vi.fn(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function open(path) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
}

function submitLogin() {
  fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "casey@example.test" } });
  fireEvent.change(screen.getByLabelText("Password", { selector: "input" }), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
}

function mockSession(user, route = () => json({ success: false, code: "NOT_FOUND", message: "Missing." }, 404)) {
  fetchMock.mockImplementation(async (url, options) => {
    const path = new URL(url).pathname;
    if (path === "/api/auth/login") return json({ token: "fixture-token", user: { role: "UNVERIFIED" } });
    if (path === "/api/auth/me") return json({ user });
    return route(path, options, new URL(url).searchParams);
  });
}

describe("authentication and routing", () => {
  it("validates login and redirects an anonymous manager route", async () => {
    open("/manager/shifts");
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert").textContent).toContain("valid email");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("validates staff signup and sends only the supported fields", async () => {
    fetchMock.mockResolvedValue(json({ user: staff }, 201));
    open("/register");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByRole("alert").textContent).toContain("Name must");
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: staff.name } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: staff.email } });
    fireEvent.change(screen.getByLabelText("Password", { selector: "input" }), { target: { value: "test-password" } });
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password", { selector: "input" }).type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "Account created. You can now sign in.");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ name: staff.name, email: staff.email, password: "test-password" });
  });
  it("uses the verified profile for STAFF navigation and clears the session on sign out", async () => {
    mockSession(staff, () => json({ assignments: [] }));
    open("/login"); submitLogin();
    expect(await screen.findByRole("heading", { name: "My schedule" })).toBeTruthy();
    expect(await screen.findByText("No assignments yet.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Staff directory" })).toBeNull();
    expect(screen.queryByRole("link", { name: "New assignment" })).toBeNull();
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe("Bearer fixture-token");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });
  it("blocks a signed-in STAFF user from a manager route", async () => {
    mockSession(staff, () => json({ assignments: [] }));
    render(<MemoryRouter initialEntries={["/login"]}>
      <Link to="/manager/staff">Open manager directory</Link><AppRoutes />
    </MemoryRouter>);
    submitLogin();
    await screen.findByRole("heading", { name: "My schedule" });
    fireEvent.click(screen.getByRole("link", { name: "Open manager directory" }));
    expect(await screen.findByRole("heading", { name: "Access denied" })).toBeTruthy();
    expect(fetchMock.mock.calls.some(([url]) => url.includes("/api/auth/staff"))).toBe(false);
  });
  it("clears an expired session on a protected 401", async () => {
    mockSession(staff, () => json({ success: false, code: "TOKEN_EXPIRED", message: "Token has expired" }, 401));
    open("/login"); submitLogin();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });
});

it("renders manager loading and empty states using API data", async () => {
  let resolve;
  mockSession(manager, path => path === "/api/shifts" ? new Promise(done => { resolve = done; }) : json({ assignments: [] }));
  open("/login"); submitLogin();
  expect(await screen.findByRole("heading", { name: "Schedule overview" })).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("Loading");
  resolve(json({ shifts: [] }));
  expect(await screen.findByText("No assignments yet.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Staff directory" })).toBeTruthy();
});

it("validates shift form and preserves the original ISO instant on a name-only edit", async () => {
  mockSession(manager, path => json(path === "/api/shifts" ? { shifts: [] } : { assignments: [] }));
  open("/login"); submitLogin();
  fireEvent.click(await screen.findByRole("link", { name: "New shift" }));
  fireEvent.click(screen.getByRole("button", { name: "Save shift" }));
  expect(screen.getByRole("alert").textContent).toContain("2 to 100");
  expect(shiftPayload({ shiftName: "Revised", startTime: localValue(shift.startTime), endTime: localValue(shift.endTime) }, shift)).toEqual({ shiftName: "Revised" });
  expect(() => shiftPayload({ shiftName: "Revised", startTime: localValue(shift.endTime), endTime: localValue(shift.startTime) })).toThrow("End time");
});

it("pages staff results, submits selected IDs and displays scheduling conflicts", async () => {
  mockSession(manager, (path, options, query) => {
    if (path === "/api/shifts") return json({ shifts: [shift] });
    if (path === "/api/auth/staff") {
      return query.has("after") ? json({ staff: [staff], nextCursor: null }) :
        json({ staff: [{ _id: "first", name: "First Staff" }], nextCursor: "first" });
    }
    if (options.method === "POST") return json({ success: false, code: "ASSIGNMENT_OVERLAP", message: "Conflict" }, 409);
    return json({ assignments: [] });
  });
  open("/login"); submitLogin();
  fireEvent.click(await screen.findByRole("link", { name: "Assignments", exact: true }));
  fireEvent.click(await screen.findByRole("link", { name: "New assignment" }));
  fireEvent.click(screen.getByRole("button", { name: "Assign staff" }));
  expect(screen.getByRole("alert").textContent).toContain("Select a staff member");
  fireEvent.click(await screen.findByRole("button", { name: "Next page" }));
  fireEvent.click(await screen.findByRole("button", { name: staff.name }));
  fireEvent.change(await screen.findByLabelText("Shift"), { target: { value: shift._id } });
  fireEvent.click(screen.getByRole("button", { name: "Assign staff" }));
  expect((await screen.findByRole("alert")).textContent).toContain("overlapping shift");
  expect(fetchMock.mock.calls.some(([url]) => url.includes("after=first"))).toBe(true);
  expect(JSON.parse(fetchMock.mock.calls.at(-1)[1].body)).toEqual({ staffId: staff._id, shiftId: shift._id });
});

it("handles retry, network, non-JSON and cancellation responses", async () => {
  fetchMock.mockResolvedValueOnce(json({ success: false, code: "LOGIN_RATE_LIMITED", message: "Too many requests." }, 429, { "Retry-After": "12" }))
    .mockResolvedValueOnce(new Response("<pre>private stack</pre>", { status: 503 }))
    .mockResolvedValueOnce(new Response("healthy"))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockRejectedValueOnce(new DOMException("cancelled", "AbortError"))
    .mockResolvedValueOnce(json({ staff: [] }));
  await expect(apiRequest("/limited")).rejects.toMatchObject({ status: 429, retryAfter: "12", message: expect.stringContaining("12 seconds") });
  await expect(apiRequest("/unavailable")).rejects.toMatchObject({ status: 503, message: expect.not.stringContaining("stack") });
  await expect(apiRequest("/health")).resolves.toBe("healthy");
  await expect(apiRequest("/offline")).rejects.toThrow("Unable to reach");
  await expect(apiRequest("/abort")).rejects.toMatchObject({ name: "AbortError" });
  await authApi.getStaff("fixture-token", "", 20, "cursor");
  const [url] = fetchMock.mock.calls.at(-1);
  expect(new URL(url).search).toBe("?limit=20&after=cursor");
});
