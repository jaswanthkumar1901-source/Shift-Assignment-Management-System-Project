# Shift Assignment Management System — Backend

The backend is an Express API using MongoDB and Mongoose. It provides STAFF registration and authentication, manager-only shift management, and manager/staff assignment endpoints.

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

Configure `MONGO_URI` for a local MongoDB database. The sample URI points to `shift_management` on loopback. `JWT_SECRET` must be at least 32 bytes. `JWT_EXPIRES_IN` defaults to `8h`; `PORT` defaults to `3000`. `FRONTEND_ORIGIN` is a comma-separated allowlist of browser origins and defaults to `http://localhost:5173`.

`MANAGER_NAME`, `MANAGER_EMAIL`, and `MANAGER_PASSWORD` are only needed by the seed command. They are never required for application startup. Replace the sample manager password with a private value that meets the seed script's 8–32 character limit.

## Manager account

Set manager seed variables in the local `.env`, then run:

```powershell
npm run seed:manager
```

The command is idempotent for an existing manager email. If that email belongs to a STAFF account, seeding stops rather than changing the account's role.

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

## Rate limiting

| Traffic | Default | Configuration |
|---|---|---|
| Login | 5 failed or in-flight attempts per 15 minutes per IP | `LOGIN_RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_WINDOW_MS` |
| Registration | 5 requests per hour per IP | `REGISTER_RATE_LIMIT_MAX`, `REGISTER_RATE_LIMIT_WINDOW_MS` |
| Protected endpoints | 120 requests per minute per verified JWT user ID | `USER_RATE_LIMIT_MAX`, `USER_RATE_LIMIT_WINDOW_MS` |
| Rejected authentication and unmatched API routes | 60 requests per minute per IP | `PUBLIC_RATE_LIMIT_MAX`, `PUBLIC_RATE_LIMIT_WINDOW_MS` |

Limits are positive integers. Window values are in milliseconds. IPv4-mapped IPv6 addresses share their IPv4 bucket, and native IPv6 clients share a bucket within each /64. Login reserves a slot before parsing the request body. Client error responses and unfinished requests keep that slot until expiry. Successful responses and server errors release the slot. Registration counts all requests, including malformed requests and successful registrations. Protected requests share a user budget across endpoints, independent of the caller's IP, after signature and claim validation and before the user lookup. Authorization still uses the role read from MongoDB. CORS preflights and the liveness endpoint are outside these quotas.

Each policy uses a process-local fixed window and retains at most `RATE_LIMIT_MAX_KEYS` active keys (default 10,000 per policy). Expired entries are pruned as requests arrive. At capacity, new keys get a temporary 503 with `Retry-After`; active keys continue to use their own quotas. A process restart clears its counters. This mode supports one API process, including local development, and requires no Redis. Before running multiple processes or containers, use a shared atomic store with expiry and explicit outage handling, or enforce equivalent shared limits at a trusted gateway. Set and monitor an edge request budget for distributed credential stuffing and tune limits against observed traffic, including shared NATs and dashboard bursts.

Leave `TRUST_PROXY_CIDRS` unset for direct connections. Behind a reverse proxy, supply a comma-separated list of its actual source addresses or narrow CIDRs. Restrict backend ingress to the trusted proxies and have the edge overwrite forwarded headers from clients. Test the full request path before deploying. [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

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

## Tests

```powershell
npm test
npm run test:unit
npm run test:models
npm run test:integration
```

`npm test` runs unit/integration tests and the isolated model validation script. Integration tests skip unless `TEST_MONGO_URI` points to a separate database whose name contains `test` and differs from the configured application database. The tests create uniquely named fixture accounts/shifts and remove only those fixture records. Use a replica-set or sharded test deployment to exercise successful transactional mutations and concurrency tests. Against standalone MongoDB, the suite verifies controlled 503 responses instead.

`test:models` reads declared collection indexes. Run it with `MONGO_URI` pointing to a separate test database whose indexes have already been initialized. Run `npm audit` to check the installed dependency versions. Unit rate-limit tests bind only to loopback and use mock time for window expiry.

### GitHub Actions

The existing unit and in-memory model validation job runs with Node.js 24 and `npm ci`. A separate job starts a disposable MongoDB 8.0 single-node replica set on the runner's loopback interface. It requires an elected primary and uses `shift_ci_test` for all fixtures and index checks. The integration step uses a different, unused database name for its application URI guard. The job uses a test-only JWT signing value and no Atlas credentials.

The API suite initializes model indexes, exercises lookup access and paging, and checks that both acknowledged writes are rolled back when a transaction callback throws. The index check then reads the persisted test indexes. MongoDB startup, integration or index verification failures fail the job. The workflow requests only `contents: read`. To reproduce locally, point `TEST_MONGO_URI` to a dedicated test database on a replica set, set a test-only `JWT_SECRET`, and set `REQUIRE_TEST_REPLICA_SET=1` before running `npm run test:integration`. Missing test configuration or a non-replica-set topology fails in that mode.

## MongoDB Atlas deployment

Do not use the local URI for a cloud deployment. Create an Atlas database user with only the required database permissions, allowlist the deployment network, and set `MONGO_URI` in the deployment secret store to the Atlas SRV URI. Do not put credentials in source control or in frontend configuration. Atlas replica sets support the transactions required by this API; verify the deployment's topology and run the integration/concurrency tests against a separate Atlas test database before production rollout. Include simultaneous assignment and shift updates, failover behavior, and the index check on the test deployment. [MongoDB transaction deployment requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

The backend does not migrate data or automatically switch to Atlas. Existing local records remain untouched by the application startup.

## Postman

1. Register a STAFF account, or seed a manager using the local-only script.
2. Log in and copy the JWT from the response.
3. Configure Postman Bearer Token authorization for protected routes.
4. Try role boundaries: STAFF requests to manager routes should return 403; missing/invalid tokens should return 401.
5. Test overlap and transaction cases only against a replica-set/sharded test database. Do not use the development database for destructive test cases.
