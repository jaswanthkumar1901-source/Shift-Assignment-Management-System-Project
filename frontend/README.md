# Shiftboard frontend

React workspace for the Shift Assignment Management System.

## Run locally

Use Node.js 24 or the Node version supported by the installed Vite release. Start the backend on port 5000 (or update the frontend API URL to use the backend's configured port). Allow the Vite origin in the backend's `FRONTEND_ORIGIN`. Use a MongoDB replica set for shift updates, shift deletion and assignment writes. See [backend setup](../backend/README.md).

```powershell
# From the repository root in one terminal
cd backend
npm.cmd ci
# Configure backend/.env using its example, including PORT=5000.
npm.cmd start
```

```powershell
# From the repository root in another terminal
cd frontend
npm.cmd ci
Copy-Item .env.example .env # Only when .env does not exist.
npm.cmd run dev
```

`VITE_API_BASE_URL` contains the public API origin. Keep credentials and signing secrets out of frontend environment variables. Serve the production build with an SPA fallback to `index.html` for client routes and configure the API origin at build time.

## Workflows

- Managers use `/manager`, `/manager/shifts`, `/manager/assignments`, and `/manager/staff` to view operational totals, maintain shifts, manage assignments, and find staff. Create/edit/detail routes are linked from their respective views.
- Staff register at `/register`, authenticate at `/login`, and see their own schedule and assignment details at `/staff`. Both roles can view `/profile`.
- Login validates the role using `/api/auth/me`. The bearer token lives in React memory. Reload and sign out clear the session. A protected request returning 401 ends the current session. The API remains the authorization boundary.
- Shifts and assignments are filtered in the browser because backend list endpoints return full lists. The manager STAFF directory uses backend cursor paging. Staff details use the user's authorized assignment list.
- Forms convert local times to ISO instants and display the active browser timezone. Unedited timestamps keep their original precision and instant. If a new local time is ambiguous during a daylight-saving rollback, the browser chooses the earlier occurrence.

## Verify

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd test
```

Frontend tests use mocked HTTP responses. A real backend smoke test should use isolated fixtures with manager and staff test accounts and a transaction-capable test database.
