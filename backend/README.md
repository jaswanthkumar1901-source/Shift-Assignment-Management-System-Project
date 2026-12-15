# Shiftboard Backend — REST API

The backend for [Shiftboard](../README.md) is an Express REST API using MongoDB and Mongoose. It provides STAFF registration and authentication, manager-only shift management, and manager/staff assignment endpoints. The public user interface is the [React frontend](../frontend/README.md), hosted on [Vercel](https://shift-assignment-management.vercel.app).

## Requirements

- Node.js 20.19 or later (Node.js 24 is supported).
- MongoDB 8 or later.
- MongoDB must run as a replica set or a sharded cluster for assignment, shift-update, and shift-delete operations. A standalone `mongod` can run the app and non-transactional endpoints, but transaction-required mutations return `503 TRANSACTIONS_REQUIRED`.

## Install and start locally

```powershell
cd backend
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env locally; do not commit it.
npm start
```

Configure `MONGO_URI` for a local MongoDB database. The sample URI points to `shift_management` on loopback. `JWT_SECRET` must be at least 32 bytes. `JWT_EXPIRES_IN` defaults to `8h`; `PORT` defaults to `3000`. `FRONTEND_ORIGIN` is a comma-separated allowlist of exact browser origins. On Render, `FRONTEND_URL` is accepted when `FRONTEND_ORIGIN` is unset or blank. If neither is set, the allowlist defaults to `http://localhost:5173`.

`MANAGER_NAME`, `MANAGER_EMAIL`, and `MANAGER_PASSWORD` are only needed by the seed command. They are never required for application startup. Replace the sample manager password with a private value that meets the seed script's 8–32 character limit.

## Manager account

Set manager seed variables in the local `.env`, then run:

```powershell
npm run seed:manager
```

Starting the server does not seed a manager. Run the seed command with the same MongoDB configuration as the running API. The command is idempotent for an existing manager email and preserves its stored password even if the environment value changes. If that email belongs to a STAFF account, seeding stops rather than changing the account's role.

## Authentication

Register STAFF:

```http
POST /api/auth/register
Content-Type: application/json

{"name":"Alex Staff","email":"alex@example.com","password":"a-long-password"}
```

Public registration always creates a STAFF account; a submitted role is not used.

Login:

```http
POST /api/auth/login
Content-Type: application/json

{"email":"alex@example.com","password":"a-long-password"}
```

Use the returned token as `Authorization: Bearer <token>`. `GET /api/auth/me` returns the authenticated profile.

## Account settings

Both roles use their bearer token for these routes:

| Route | Request | Result |
|---|---|---|
| `GET /api/auth/me` | No body | Current profile, including optional phone |
| `PATCH /api/auth/me` | `name` and/or `phone` | Updated public profile |
| `PATCH /api/auth/password` | `currentPassword`, `newPassword`, `confirmPassword` | Password changed. Sign in again on each device. |

Phone numbers use international format with a leading plus and 8–15 digits. An empty phone clears the field. Email, role and account ID are read-only. Email registration retains its unique index. Username, verified email changes and photo upload require separate backend support.

Password changes are capped at five requests per authenticated user in 15 minutes by default. They require the current password and a different, matching new password of 12–32 characters and at most 72 UTF-8 bytes. The server hashes the new value with bcrypt and atomically increments a token version. Existing users and tokens without a version are treated as version zero. The optional schema additions need no backfill. Deploy the backend before the frontend. Every API instance must run the version check before password changes are enabled for users.

## Rate limiting

| Traffic | Default | Configuration |
|---|---|---|
| Login credential failures | 5 failures in a rolling 15-minute window per client IPv4 address or IPv6 /64 and normalized login email | Fixed policy |
| Aggregate login failures | 30 failures in a rolling 15-minute window per client IP key, followed by a 5-minute block | `LOGIN_IP_FAILURE_MAX` |
| Raw login POST requests | 60 per minute per client IP key, before JSON parsing | `LOGIN_REQUEST_RATE_LIMIT_MAX`, `LOGIN_REQUEST_RATE_LIMIT_WINDOW_MS` |
| Registration | 5 requests per hour per IP | `REGISTER_RATE_LIMIT_MAX`, `REGISTER_RATE_LIMIT_WINDOW_MS` |
| Protected endpoints | 120 requests per minute per verified JWT user ID | `USER_RATE_LIMIT_MAX`, `USER_RATE_LIMIT_WINDOW_MS` |
| Rejected authentication and unmatched API routes | 60 requests per minute per IP | `PUBLIC_RATE_LIMIT_MAX`, `PUBLIC_RATE_LIMIT_WINDOW_MS` |

Limits are positive integers. Configurable windows use milliseconds. IPv4-mapped IPv6 addresses share their IPv4 key. Native IPv6 clients share a key within each /64.

A fifth invalid-credential response still returns 401 and starts a 3-minute lockout. The next request for that IP and login email gets 429 with the remaining time in `Retry-After`. New sequences of five failures produce lockouts of 5, 10, and at most 15 minutes. Requests during a lock leave its expiry and escalation unchanged. After 24 hours without a failure, the next lockout is 3 minutes again. Successful authentication clears the pair's current failure sequence and preserves its escalation history until the quiet period expires. It also preserves the independent IP budgets. Unknown emails use the same public error and throttling policy as registered emails. There is no account-wide lock.

Only credential failures affect progressive and aggregate failure counts. Concurrent checks reserve capacity until authentication finishes and may receive a temporary 503 if all slots are in flight. Preflights remain outside the budgets. Registration keeps its own POST quota. Protected schedule reads retain the ordinary verified-user quota.

The rate-limit stores are process-local and bounded by `RATE_LIMIT_MAX_KEYS` (default 10,000 per policy). A restart clears their history. Use a shared atomic store or equivalent edge enforcement before running multiple backend processes. The pair keys are derived with a process-local secret, and the limiter does not store submitted passwords or JWTs.

For direct connections, leave `TRUST_PROXY_CIDRS` unset. On Render, use that variable only with verified ingress proxy addresses or narrow CIDRs for the actual request path. Express resolves the forwarded chain from the socket toward the first untrusted address. Do not use Render's outbound ranges, blanket trust, or the leftmost client-supplied header. Validate the full chain, IPv4/IPv6 behavior, and a direct spoofed header in staging before activating the setting. Without verified ingress configuration, the backend falls back to the socket address, which can group proxied visitors in the aggregate budgets. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 120

{"success":false,"message":"Too many requests. Try again later.","code":"LOGIN_RATE_LIMITED"}
```

`Retry-After` is in seconds and exposed to allowlisted browser origins. Clients should wait before retrying and avoid automatically retrying login or registration in a loop.

## API endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness response |
| POST | `/api/auth/register` | Public, rate-limited | Register STAFF |
| POST | `/api/auth/login` | Public, rate-limited | Issue JWT |
| GET | `/api/auth/me` | STAFF, MANAGER | Current profile |
| GET | `/api/auth/staff` | MANAGER | Look up STAFF for an assignment |
| POST | `/api/shifts` | MANAGER | Create shift |
| GET | `/api/shifts` | MANAGER | List shifts, ordered by start time |
| GET | `/api/shifts/:id` | MANAGER | Read a shift |
| PATCH | `/api/shifts/:id` | MANAGER | Partially update name and/or times |
| DELETE | `/api/shifts/:id` | MANAGER | Delete an unassigned shift |
| POST | `/api/assignments` | MANAGER | Assign STAFF to a shift |
| GET | `/api/assignments` | MANAGER | List assignments |
| GET | `/api/assignments/:id` | MANAGER | Read an assignment |
| GET | `/api/assignments/my` | STAFF | List only the caller's assignments |
| DELETE | `/api/assignments/:id` | MANAGER | Remove an assignment |

### Manager STAFF lookup

Use `GET /api/auth/staff` with a MANAGER bearer token. Results include eligible STAFF accounts regardless of whether they already have an assignment. Each entry contains only `_id` and `name`.

| Query parameter | Behavior |
|---|---|
| `search` | Optional, case-insensitive literal name prefix. If supplied, the trimmed value must contain 1–100 characters. |
| `limit` | Optional integer from 1 to 50. Defaults to 20. |
| `after` | Optional ObjectId cursor from `nextCursor`; continue with the same search. Results are ordered by ascending `_id`. |

```http
GET /api/auth/staff?search=Alex&limit=20
Authorization: Bearer <manager-token>
```

```json
{
  "success": true,
  "count": 1,
  "staff": [{"_id": "507f1f77bcf86cd799439011", "name": "Alex Staff"}],
  "nextCursor": null
}
```

`count` is the number of entries on the page. A null `nextCursor` marks the last page. No matches returns HTTP 200 with `count: 0`, an empty `staff` array and a null cursor. Invalid, unknown or repeated query parameters return 400 `INVALID_STAFF_QUERY`. Missing or invalid credentials return 401, and an authenticated STAFF user receives 403. The route uses the normal authenticated API rate limit.

### Request examples

Create a shift:

```http
POST /api/shifts
Authorization: Bearer <manager-token>
Content-Type: application/json

{"shiftName":"Morning Shift","startTime":"2030-01-10T09:00:00Z","endTime":"2030-01-10T13:00:00Z"}
```

Update a shift with PATCH (only supplied fields change):

```http
PATCH /api/shifts/<shift-id>
Authorization: Bearer <manager-token>
Content-Type: application/json

{"shiftName":"Updated Morning Shift"}
```

Assign a staff member:

```http
POST /api/assignments
Authorization: Bearer <manager-token>
Content-Type: application/json

{"staffId":"<staff-object-id>","shiftId":"<shift-object-id>"}
```

Successful responses use `{"success":true,...}`. List responses include `count` and an array named `shifts` or `assignments`. Errors use `{"success":false,"message":"...","code":"..."}`. Common statuses include 400 (invalid payload/ID), 401 (missing/invalid/expired token), 403 (wrong role), 404 (missing resource), 409 (duplicate or overlapping assignment; or shift has assignments), 413 (request too large), 429 (rate limit exceeded), and 503 (temporary limiter capacity, transactions unavailable, or transient transaction failure).

Shift deletion is deliberately restrictive: a shift with one or more assignments is not cascaded or deleted and returns `409 SHIFT_HAS_ASSIGNMENTS`. Remove its assignments first.

## Transactions and concurrency

Assignment creation/removal and shift update/deletion use MongoDB transactions. The operations increment `assignmentVersion` on the involved shift and staff user documents inside the transaction. Concurrent operations targeting the same shift or staff member then contend on shared records; MongoDB transaction retries rerun the overlap check against the newer committed state. This prevents a check-then-write race for overlapping staff assignments.

MongoDB standalone servers do not support transactions. On such a server, transaction-required writes fail closed with `503 TRANSACTIONS_REQUIRED`; they do not fall back to unsafe non-transactional writes. Shift creation and read endpoints do not require transactions.

## Maintenance checks

```powershell
npm run db:verify-indexes
```

Run the index check with `MONGO_URI` set to the deployment or isolated database you intend to verify. GitHub Actions checks backend JavaScript syntax and runs frontend lint and build with locked dependencies.

## MongoDB Atlas deployment

Do not use the local URI for a cloud deployment. Create an Atlas database user with only the required database permissions, allowlist the deployment network, and set `MONGO_URI` in the deployment secret store to the Atlas SRV URI. Do not put credentials in source control or in frontend configuration. Atlas replica sets support the transactions required by this API; verify the deployment's topology and verify scheduling and concurrent writes against a separate Atlas test database before production rollout. Include simultaneous assignment and shift updates, failover behavior, and the index check on the test deployment. [MongoDB transaction deployment requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

The backend does not migrate data or automatically switch to Atlas. Existing local records remain untouched by the application startup.

## Postman

1. Register a STAFF account, or seed a manager using the local-only script.
2. Log in and copy the JWT from the response.
3. Configure Postman Bearer Token authorization for protected routes.
4. Try role boundaries: STAFF requests to manager routes should return 403; missing/invalid tokens should return 401.
5. Test overlap and transaction cases only against a replica-set/sharded test database. Do not use the development database for destructive test cases.

## Render deployment and root URL

The backend is hosted at `https://shift-assignment-management.onrender.com`. The supported public health endpoint is [GET /health](https://shift-assignment-management.onrender.com/health). Opening the service root `/` currently returns `ROUTE_NOT_FOUND`: this is an expected response from the API's unmatched-route handler, **not** evidence that the deployment is down. The frontend website runs separately on Vercel.

To present a friendly API welcome response at `/`, add an explicit public `GET /` handler **before** the 404 handler, without exposing secrets or changing existing API routes. This is optional and not currently documented as implemented.

For the complete project overview, see the [root README](../README.md).
