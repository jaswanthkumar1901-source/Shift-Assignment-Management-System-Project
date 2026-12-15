# Shiftboard Frontend

The React/Vite client for the [Shiftboard Shift Assignment Management System](../README.md). The frontend is deployed on [Vercel](https://shift-assignment-management.vercel.app) and communicates with the [Express backend](../backend/README.md) through HTTPS.

## Requirements

- Node.js compatible with the installed Vite version (Node.js 24 is supported).
- npm and a running Shiftboard backend.
- A backend `FRONTEND_ORIGIN` or `FRONTEND_URL` configuration allowing the frontend origin.

## Local development

From the repository root, start the backend in one terminal:

```powershell
cd backend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Configure MONGO_URI, JWT_SECRET, PORT=5000 and FRONTEND_ORIGIN.
npm.cmd start
```

In a second PowerShell terminal:

```powershell
cd frontend
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Configure VITE_API_BASE_URL=http://localhost:5000 in .env.
npm.cmd run dev
```

For Git Bash, use `npm` rather than `npm.cmd` and copy `.env.example` to `.env` with `cp` if needed.

**Frontend environment:** `VITE_API_BASE_URL` must be the backend origin, for example `http://localhost:5000` locally or `https://shift-assignment-management.onrender.com` in production. Do not put credentials or JWT signing secrets in Vite environment variables: Vite embeds exposed values in the browser bundle.

## Workspaces and navigation

| Role | Main workspace | Capabilities |
| --- | --- | --- |
| MANAGER | `/manager` | Dashboard, weekly roster, shift CRUD, assignments, staff directory, calendar |
| STAFF | `/staff` | Personal schedule, own assignments and calendar |
| Both | `/profile` and account settings | Update display name/phone, change password, choose appearance |

The application also supports registration, login, role-aware navigation and an access-denied page. A successful login routes the user to a page allowed for their role or to their default dashboard. `/dashboard` resolves to the appropriate workspace.

## Authentication and session restoration

- The frontend saves the JWT in **tab-scoped `sessionStorage`** and restores the current user with `GET /api/auth/me` before deciding which protected route to render.
- A refresh in the same tab retains a valid session. An independent browser session may require a new sign-in.
- A confirmed invalid, expired or revoked token clears the session. Explicit sign-out and successful password change also clear it.
- Temporary network/backend failures show a retry state without automatically erasing the saved token.
- The backend, not the UI, is the final authority for MANAGER and STAFF permissions.

## Scheduling interface

- Create and edit shifts with **Start date**, **Start time**, **End date** and **End time** as separate controls.
- Dates display as `DD/MM/YYYY`; the accessible calendar supports keyboard navigation.
- A custom **24-hour analog clock** lets users select hours and minutes, with numeric keyboard input and Cancel/OK actions.
- Visible time fields show `HH:MM`, without seconds or milliseconds.
- Local date/time selections are converted into ISO instants for the API. Overnight shifts are supported.
- Editing a shift's name without changing its dates preserves the original timestamp precision and instant.
- Calendars use the browser's timezone and show overnight assignments on the dates they overlap.

Daylight-saving transitions can create nonexistent or repeated local times. Follow the application's validation behavior and check timezone-sensitive schedules before saving.

## Dashboard and appearance

The manager dashboard summarizes operational activity and provides a weekly staff roster. The staff dashboard shows the authenticated user's schedule and upcoming assignments. Calendar navigation supports week-by-week browsing. Responsive layouts support desktop and mobile screens.

The account menu provides Light, Dark and System appearance modes. Personal details and password change actions use authenticated backend endpoints.

## API interaction

The API client reads `VITE_API_BASE_URL`, sends JSON requests and attaches `Authorization: Bearer <token>` when authenticated. It displays controlled messages for common API errors and rate-limit `Retry-After` responses. Login and registration requests are rate-limited by the backend; avoid automatic retry loops.

## Quality checks

```bash
cd frontend
npm run lint
npm run build
```

For end-to-end checks, verify MANAGER and STAFF sign-in, refresh persistence, role boundaries, shift create/edit, analog time selection, overnight schedules, theme changes and mobile layout. Use test accounts and a disposable database for destructive writes.

## Vercel deployment

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `frontend` |
| Framework | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Environment | `VITE_API_BASE_URL=https://shift-assignment-management.onrender.com` |

Ensure SPA route fallback serves `index.html` for direct navigation to frontend routes. Redeploy after changing build-time environment variables. Configure the Render backend to allow the exact Vercel production origin in CORS.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Login blocked by browser | Exact CORS origin, preflight and POST response headers |
| Login disappears on refresh | Session restoration, token validity and `/api/auth/me` response |
| Access denied | Role, protected route and saved destination |
| `API_CONFIGURATION` error | `VITE_API_BASE_URL` and HTTPS origin |
| Build fails | `npm run lint`, `npm run build`, unresolved merge markers |
| Backend root shows `ROUTE_NOT_FOUND` | Use backend `/health`; the website is on Vercel |

For backend API details, environment settings, transaction requirements and security limits, see the [Backend README](../backend/README.md).
