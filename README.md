# Shiftboard — Shift Assignment Management System

A full-stack workforce scheduling application built with **MongoDB, Express, React, and Node.js (MERN)**. Shiftboard gives managers tools to create shifts and assign staff, while staff members can view their own schedules in a dedicated workspace.

**Live app:** [Shiftboard](https://shift-assignment-management.vercel.app) · **API health:** [Render health endpoint](https://shift-assignment-management.onrender.com/health) · **Source:** [GitHub repository](https://github.com/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project)

## Features

| Manager | Staff | Both roles |
| --- | --- | --- |
| Weekly roster and dashboard | Personal weekly schedule | JWT-based sign-in |
| Create, edit and delete shifts | View assigned shifts | Profile and account settings |
| Assign and remove staff | View assignment details | Change password |
| Staff directory with search | Role-restricted access | Light, Dark and System themes |
| Scheduling calendar | Overnight shift display | Session restoration on refresh |

- **Scheduling:** separate start/end dates and times, a 24-hour analog time picker, ISO timestamp API requests and overnight shift support.
- **Access control:** public registration creates STAFF accounts; managers are provisioned through a controlled seed script. Backend routes enforce role permissions.
- **Safety checks:** duplicate/overlapping assignment prevention, transaction-backed scheduling changes, password hashing and progressive login rate limiting.
- **Responsive UI:** React dashboards, calendars, loading states and mobile layouts.

## Technology

| Layer | Stack | Hosting |
| --- | --- | --- |
| Frontend | React, Vite, JavaScript, CSS | Vercel |
| Backend | Node.js, Express, JWT | Render |
| Database | MongoDB, Mongoose | MongoDB Atlas |

## Architecture

```text
Browser → React / Vite frontend (Vercel)
                │ HTTPS + JWT Bearer
                ▼
        Express REST API (Render)
                │
                ▼
        MongoDB Atlas replica set
```

The frontend performs navigation and presentation. The backend validates tokens, permissions, payloads and scheduling constraints. The database must support transactions for assignment writes and certain shift mutations.

## Repository layout

```text
Shift-Assignment-Management-System-Project/
├── backend/            # Express API, models, routes, services and scripts
│   └── README.md       # Backend setup, security and endpoint reference
├── frontend/           # React application and UI components
│   └── README.md       # Frontend setup and workflows
└── README.md           # Project overview
```

## Local setup

**Prerequisites:** a compatible Node.js version (Node 24 supported), npm, and a MongoDB replica set or Atlas connection. See the detailed instructions for environment variable names and configuration.

**Backend** (terminal 1):

```bash
cd backend
npm ci
# Create backend/.env from backend/.env.example and configure it locally.
npm start
```

**Frontend** (terminal 2):

```bash
cd frontend
npm ci
# Create frontend/.env from frontend/.env.example and set VITE_API_BASE_URL.
npm run dev
```

The frontend normally runs on Vite's development port; ensure its origin is permitted by the backend CORS configuration. Never commit `.env` files or credentials. The backend defaults to port 3000 unless `PORT` is configured; set `PORT=5000` if following a 5000-port local setup.

For complete instructions, read [Backend README](backend/README.md) and [Frontend README](frontend/README.md).

## API at a glance

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | Health check |
| `POST /api/auth/register` | STAFF registration |
| `POST /api/auth/login` | Sign in |
| `GET /api/auth/me` | Authenticated profile |
| `PATCH /api/auth/me` | Update profile |
| `PATCH /api/auth/password` | Change password |
| `/api/shifts` | Manager shift management |
| `/api/assignments` | Manager assignment management |
| `GET /api/assignments/my` | Staff's own assignments |

See the [full API reference](backend/README.md#api-endpoints) for methods, roles and examples.

## Deployment

- **Render:** deploy `backend/` from `main`, run `npm ci` and `npm start`, configure MongoDB/JWT secrets and exact frontend CORS origin, and use `/health` as the health-check path.
- **Vercel:** deploy `frontend/` from `main` using Vite; run `npm ci`, build with `npm run build`, publish `dist/`, and configure `VITE_API_BASE_URL` to the HTTPS Render origin.
- **MongoDB Atlas:** configure a database and credentials in Render's secret environment; use a replica-set deployment for transaction-backed operations.

Opening the backend's root URL `/` may show `ROUTE_NOT_FOUND` because the backend is an API, not the website. Use `/health` to check its availability. The public frontend is hosted separately on Vercel.

## Verification

```bash
cd frontend
npm run lint
npm run build
```

Test both roles, session refresh, direct protected links, assignment overlaps, and shift creation/editing against dedicated test accounts. Do not run destructive test cases against production records.

## Screenshots

Add actual screenshots to a repository directory such as `docs/screenshots/` and link them here after committing the images. Suggested views: manager dashboard, staff dashboard, weekly calendar, create shift analog clock, and account settings.

## Further documentation

- [Backend setup, endpoints, rate limiting and MongoDB transactions](backend/README.md)
- [Frontend architecture, scheduling UI and Vercel deployment](frontend/README.md)

## Potential enhancements

Shared/distributed rate limiting for multi-instance deployments, optional notification workflows, and richer reporting are possible future improvements; they are **not** presented as current features.
