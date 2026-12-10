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

Use the returned token as `Authorization: Bearer <token>`. `GET /api/auth/me` returns the authenticated profile. Login is limited to 10 attempts per client IP per 15-minute window in each application process. This in-memory limit is not shared across multiple instances; use a shared store if deploying multiple API replicas.

## API endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness response |
| POST | `/api/auth/register` | Public | Register STAFF |
| POST | `/api/auth/login` | Public, rate-limited | Issue JWT |
| GET | `/api/auth/me` | STAFF, MANAGER | Current profile |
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

Successful responses use `{"success":true,...}`. List responses include `count` and an array named `shifts` or `assignments`. Errors use `{"success":false,"message":"...","code":"..."}`. Common statuses include 400 (invalid payload/ID), 401 (missing/invalid/expired token), 403 (wrong role), 404 (missing resource), 409 (duplicate or overlapping assignment; or shift has assignments), 413 (request too large), 429 (login rate limit), and 503 (transactions unavailable or transient transaction failure).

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

`test:models` only reads declared collection indexes. It does not call `Model.init()` or create indexes.

## MongoDB Atlas deployment

Do not use the local URI for a cloud deployment. Create an Atlas database user with only the required database permissions, allowlist the deployment network, and set `MONGO_URI` in the deployment secret store to the Atlas SRV URI. Do not put credentials in source control or in frontend configuration. Atlas replica sets support the transactions required by this API; verify the deployment's topology and run the integration/concurrency tests against a separate Atlas test database before production rollout.

The backend does not migrate data or automatically switch to Atlas. Existing local records remain untouched by the application startup.

## Postman

1. Register a STAFF account, or seed a manager using the local-only script.
2. Log in and copy the JWT from the response.
3. Configure Postman Bearer Token authorization for protected routes.
4. Try role boundaries: STAFF requests to manager routes should return 403; missing/invalid tokens should return 401.
5. Test overlap and transaction cases only against a replica-set/sharded test database. Do not use the development database for destructive test cases.
