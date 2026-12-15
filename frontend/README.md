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
- Login validates the role using `/api/auth/me`. The bearer token is kept in tab-scoped session storage. Refresh and direct navigation in the same tab restore the user through GET /api/auth/me. Temporary failures offer a retry without clearing the token. Signing out, changing your password, or a confirmed session rejection clears it. The API remains the authorization boundary.
- Shifts and assignments are filtered in the browser because backend list endpoints return full lists. The manager STAFF directory uses backend cursor paging. Staff details use the user's authorized assignment list.
- Forms convert local times to ISO instants and display the active browser timezone. Unedited timestamps keep their original precision and instant. If a new local time is ambiguous during a daylight-saving rollback, the browser chooses the earlier occurrence.

## Verify

```powershell
npm.cmd run lint
npm.cmd run build
```

For browser checks involving writes, use dedicated manager and staff accounts on a disposable MongoDB replica set.


## Production deployment

Set the Vercel production branch to main, the root directory to frontend, and the framework to Vite. Install with npm ci, build with npm run build, and publish dist. Set the Production VITE_API_BASE_URL to the public HTTPS Render service origin and redeploy so Vite includes it in the bundle.

Set the Render branch to main and its root directory to backend. Use npm ci to build, npm start to launch, and /health for the health check. Configure FRONTEND_URL to the exact Vercel production origin, or include that origin in FRONTEND_ORIGIN if it is set. A 204 login preflight must also include Access-Control-Allow-Origin matching the browser origin. Check the same header on the login POST response.

## Dashboard and account settings

The manager and staff dashboards include weekly roster views, with dedicated calendar routes for each role. Weeks start Monday in the browser timezone. Overnight assignments appear on each affected date, and visible segments are clipped to local day boundaries.

Account settings let users update a display name and optional phone and change their password. Choose Light, Dark or System under Appearance in the account menu. Theme preferences are stored in the browser. Protected deep links restore the session before routing. A tab without a saved token prompts for sign-in. Deploy the backend account endpoints before publishing this frontend.
