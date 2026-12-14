# Backend readiness report

**Project** Shift Assignment Management System  
**Audit date** 11 December 2026  
**Revision** `develop` at `b01531595192252448b37d3735e73150ebc7dd1e`

## A. Executive summary

**CONDITIONALLY READY.** React development can begin with authentication, the staff dashboard, manager shift management, and manager assignment views. The manager assignment form needs a STAFF discovery API to support selecting a staff member, which the data model documentation describes. Assignment creation already works when a valid staff ID is available. Use a replica set for full local integration. The current Atlas deployment and browser-to-API setup were not exercised.

The checkout was clean at baseline and matched the live remote head. GitHub confirmed PR #1 merged and Backend CI succeeded on the exact audited revision. A fresh locked install and local replica set independently passed 11 unit tests, one API integration suite, 16 schema validation cases, seven persisted index checks, and a separate rollback and fixture-cleanup probe. npm reported zero known vulnerabilities. CI currently omits the replica-set checks.

Of the 26 traceability rows below, **20 are verified, two are missing, and four are not verified**. The findings register has **zero critical, two high, five medium and three low** findings.

## B. Requirements traceability matrix

The baseline is [the documented API](../backend/README.md#api-endpoints), [the documented data rules](collection-diagram.md#data-integrity-and-scheduling-rules), and the evidence checks requested in this audit. The prior audit is historical and points to an earlier feature revision. Paths below are relative to the repository root. “Verified” can mean source verification or runtime verification, as indicated in each row. Recommendations such as pagination and token refresh are tracked separately from documented behavior.

| ID | Requirement | Implementation and evidence | Coverage | Status |
|---|---|---|---|---|
| V01 | Register STAFF | `backend/routes/userRoutes.js:12`, `controllers/registerUserController.js:3` and `services/userServices.js:5` create a normalized STAFF user server-side | API lines 110–152 cover invalid, valid, duplicate and submitted MANAGER role | VERIFIED |
| V02 | Store password hashes and withhold them from clients | `backend/services/userServices.js:39–45` hashes with bcrypt. `models/user.js:6,28–38` excludes hashes from regular selection and serialization | Model validation plus API login and profile checks at 123–175 | VERIFIED |
| V03 | Login and expiring JWT | `backend/controllers/loginUserController.js:15–23` issues a token using `utils/generateToken.js:8–16` | Manager/staff login, wrong credentials, expiry at API 123–186 | VERIFIED |
| V04 | Authorized profile and rejected invalid tokens | `backend/middleware/authMiddleware.js:9–86`, `routes/userRoutes.js:15` | Missing, invalid, expired and valid bearer cases, plus sanitized lookup failure in limiter unit test | VERIFIED |
| V05 | Only MANAGER can manage shifts and staff allocations | `backend/routes/shiftRoutes.js:12–49`, `routes/assignmentRoutes.js:8–41`, `middleware/roleMiddleware.js:4–22` use the live database role | API 259–278, 311–326 and 398–405. Unit test denies STAFF shift creation | VERIFIED |
| V06 | STAFF sees own assignments only | `backend/routes/assignmentRoutes.js:22–27`, `controllers/assignmentController.js:70`, `services/assignmentService.js:90–92` use the caller's ID | API 306–317, 394–405, 463–470 | VERIFIED |
| V07 | Create shifts | `backend/controllers/shiftController.js:73–96` sets creator from the authenticated user | API 193–256 | VERIFIED |
| V08 | List and retrieve shifts | `backend/services/shiftService.js:55–59` lists by ascending start time and reads by ID | API 259–273, including invalid and missing IDs | VERIFIED |
| V09 | Validate names, calendar dates, timezone and ordering | `backend/utils/shiftValidation.js:1–67`, `controllers/shiftController.js:18–71`, `models/shift.js:4–20` | Unit timezone/calendar and name cases, model range cases and invalid HTTP requests | VERIFIED |
| V10 | Update shifts and protect existing schedules | `backend/services/shiftService.js:61–153` checks allowed fields, merged range and affected staff in the transaction | API 280–303 and 379–388, plus race at 486–521 | VERIFIED |
| V11 | Delete only unassigned shifts | `backend/services/shiftService.js:155–185` checks references again within the transaction | API 411–439 covers rejection and successful deletion | VERIFIED |
| V12 | Assign STAFF to an existing shift | `backend/controllers/assignmentController.js:11–42`, `services/assignmentService.js:13–74` validate IDs, references and role | API 323–361 and 421–432 | VERIFIED |
| V13 | Retrieve and remove assignments | `backend/controllers/assignmentController.js:51–86`, `services/assignmentService.js:77–115` | API 391–419 and 523–526 | VERIFIED |
| V14 | Prevent duplicate email and assignment pair | `backend/models/user.js:8`, `models/assignment.js:16–19`, `services/assignmentService.js:45–51` | Both unique index flags verified on MongoDB and duplicate requests returned 409 | VERIFIED |
| V15 | Prevent overlapping assignments and allow touching shifts | `backend/services/concurrencyService.js:54–77`, `services/assignmentService.js:53–64` | API 364–388 and half-open interval unit test | VERIFIED |
| V16 | Serialize competing scheduling writes | `backend/services/concurrencyService.js:6–42` and `transactionService.js:18–53` coordinate writes on shift and staff documents | API 453–521 covers assignment vs assignment and assignment vs shift update. Local rollback probe confirmed abort after a successful write | VERIFIED |
| V17 | Schemas, references and seven indexes | `backend/models/{user,shift,assignment}.js` and `scripts/verifyModels.js:8–64` | 16 schema cases and seven server-reported index checks. Assignment input/reference behavior covered in API | VERIFIED |
| V18 | Consistent JSON errors, CORS and single-instance limits | `backend/app.js:12–55`, `middleware/errorMiddleware.js:18–55`, `middleware/loginRateLimit.js:11–89` | Loopback HTTP units, integration preflight and login quota. Parser behavior inspected in source | VERIFIED |
| V19 | Merged PR, synchronized checkout and locked dependencies | Merge parents, live remote HEAD match, zero divergence, no unresolved index entries, successful clean `npm ci` and GitHub metadata | Commands in F and G | VERIFIED |
| V20 | Unit/model CI executes for intended events | `.github/workflows/backend-ci.yml:2–36` and successful run for exact HEAD | GitHub hosted workflow, Node 24, plus independently rerun suites | VERIFIED |
| U01 | Manager can discover STAFF to select for an assignment | `docs/collection-diagram.md:17` describes selecting staff. No route supplies eligible staff. Assignment list only exposes users with existing assignments | Route inventory and empty frontend service stub | MISSING |
| U02 | Integration is continuously exercised in CI | `.github/workflows/backend-ci.yml` runs units and in-memory model validation only | Hosted workflow inspection | MISSING |
| U03 | Current Atlas connectivity, topology and seven persisted indexes | `backend/config/db.js:3–12`, `README.md:158–162` | Historical claim only for Atlas. Local replica independently passed. No certified isolated Atlas test target used | NOT VERIFIED |
| U04 | Production retry, failover and competing deletion behavior | `backend/services/transactionService.js:11–53` and `shiftService.js:155–185` | Local clean rollback and two races passed. No primary failover, unknown commit outcome or assignment-vs-shift-delete test | NOT VERIFIED |
| U05 | Hosted CI is a mandatory merge gate | GitHub branch endpoint returned `protected: false`. Effective ruleset/status enforcement was not independently established | Public branch metadata. Workflow trigger scope alone cannot prove a merge gate | NOT VERIFIED |
| U06 | Actual browser deployment and production ingress | `backend/app.js:12–40` and empty `frontend/src/services/api.js` and `frontend/.env.example` | HTTP preflight passed for localhost. Browser, deployment-origin, ingress proxy and production limits were not exercised | NOT VERIFIED |

Controller, service and model references abbreviated inside the matrix are all under `backend/`. Test line references marked API refer to `backend/tests/integration/api.test.js`.

## C. Functional verification

- **Authentication.** Registration returns the new STAFF profile. Login returns a bearer token and the profile. Invalid credentials and invalid, missing or expired bearer tokens use 401. Authorization resolves role using the current database record. Registration cannot create a manager. The manager seed command is administrative and was reviewed without execution. It checks for existing staff collisions, hashes the password and disconnects in `backend/scripts/seedManager.js:17–92`.
- **Authorization.** Manager CRUD applies across shifts and assignments. The documented policy is role-wide access, with creator and assigner stored as metadata. No manager-to-manager ownership restriction is specified. STAFF has `/me` and the caller-filtered assignment list. An assignment detail route remains manager-only even for the staff member assigned to it.
- **Scheduling.** Valid overlapping shift templates can exist. Only overlapping assignments for the same staff member are prohibited. Submitted timezone offsets are converted into instants, and adjacent assignments are valid. Updates recheck affected staff. Deleting an assigned shift returns 409 and preserves its assignments.
- **API surface.** Fourteen business routes, including liveness, are enumerated in H. Login and registration each have an intentional rate-limit middleware registration in `backend/app.js:38–39` and a terminal handler in `backend/routes/userRoutes.js:12–13`. No competing terminal handlers or unresolved merge conflicts were found. An unused `cookie-parser` dependency and a redundant interval helper are maintenance notes, not a second auth or scheduling implementation.

## D. Database verification

| Collection | Required fields, defaults and types | Persisted secondary indexes checked on the local replica set |
|---|---|---|
| `users` | Name, email and password hash are strings. Role is required, defaults to STAFF and admits only STAFF or MANAGER. `assignmentVersion` is a nonnegative integer, default zero. Timestamps enabled. | `email_1` unique, `role_1` |
| `shifts` | Name is a trimmed required string, 2–100 characters. Start/end are required dates with end after start. `createdBy` is a required User ObjectId. `assignmentVersion` defaults to zero. Timestamps enabled. | `startTime_1_endTime_1`, `createdBy_1` |
| `assignments` | `staffId`, `shiftId`, `assignedBy` are required ObjectId references. Timestamps enabled. | `staffId_1_shiftId_1` unique, `shiftId_1`, `assignedBy_1` |

`backend/scripts/verifyModels.js:48–64` compared names, key order and unique flags. This verifies the actual local indexes, including both unique constraints. API duplicate cases confirmed application behavior. The audit did not bypass application guards to force raw duplicate inserts. MongoDB references are application-enforced. Authorized shift and assignment writes derive manager IDs from the authenticated account and validate the target shift and STAFF before persisting. Out-of-band database writes can violate those references.

The overlap invariant comes from the shared document writes and the in-transaction overlap check. Both operations in each race contend on the same shift or affected staff documents. This ensures the retry can reevaluate the check using current committed state. The shift deletion guard uses the same shift lock. The session wrapper requests primary reads, snapshot read concern and majority write concern. It uses the driver's retry behavior and closes the session in `finally`. The independent rollback probe wrote a fixture in a session, confirmed it was visible inside the transaction, threw an intentional error, and confirmed the fixture was absent outside the transaction. The checked-in suite still has no explicit rollback injection. [MongoDB Node.js transaction guidance](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/)

The shift list's sort can use the prefix of the time index. The staff filter and the shift-reference checks have useful key prefixes. Manager assignment lists sort on unindexed `createdAt`, and the current staff lookup index does not include its `createdAt` sort. Both lists are unbounded. Overlap checks fetch relevant shift IDs and run per affected staff during a time edit. Query plans and load limits remain unverified with real cardinality. See `backend/services/assignmentService.js:77–92`, `shiftService.js:55–57,111–132`, `concurrencyService.js:45–77`.

`backend/config/db.js:3–12` sets a five-second server-selection timeout and `backend/server.js:10–24` awaits the connection and sets a failing exit code on startup errors. No live Atlas or production write was performed. Standalone failure handling was reviewed in code and unit error classification. The fresh database run used a replica set and did not independently rerun the standalone integration branch.

## E. Security findings

Severity is scoped to the project's current frontend and deployment plan. These are observed design or verification gaps, not confirmed compromises.

| ID | Severity | Evidence and impact | Recommended fix |
|---|---|---|---|
| H1 | High | `docs/collection-diagram.md:17`, `backend/routes/assignmentRoutes.js:8–41` and `controllers/assignmentController.js:11–27`. A manager cannot discover a STAFF member with no assignments for the picker. | Add a manager-only, bounded STAFF lookup returning an ID and display name, with any other field justified by UI needs. Test manager access, STAFF/anonymous rejection and returned field allowlist. |
| H2 | High | `.github/workflows/backend-ci.yml:30–36` skips integration, persisted indexes and rollback. Public branch metadata shows `protected: false`, and an effective required gate is unverified. | Add an isolated replica-set job with explicit test DB setup, verify its check is required on `develop`, give checkout read-only permissions, and add the rollback probe to the suite. |
| M1 | Medium | `backend/services/userServices.js:37–38,73–75`. Registration reveals duplicate email, and login skips the password check for unknown accounts, leaving a possible timing difference. | Review a uniform outward registration flow and comparable password verification work on failed login. Coordinate any response change with the client. |
| M2 | Medium | `backend/middleware/loginRateLimit.js:28–89`, `app.js:12–40`, `middleware/authMiddleware.js:37–52`. Fixed quotas are per process, reset on restart and share NAT/prefix budgets. JSON parsing and invalid-token cryptographic verification can happen before the public quota. | Use an upstream request/connection budget, explicit trusted proxy CIDRs and a shared limiter before horizontal scaling. Verify forwarded headers end to end. |
| M3 | Medium | `backend/services/assignmentService.js:77–92`, `shiftService.js:55–57`, `concurrencyService.js:54–77`. Unbounded reads and per-staff overlap lookups can amplify load. | Measure queries with representative data. If needed, add paging and filters with stable ordering and appropriate indexes. |
| M4 | Medium | `backend/server.js:10–32`, `app.js:44–46`, `config/db.js:8–10`. Health reports HTTP liveness only. Runtime readiness, signal handling, and clean request/database drain are absent. | Add database-aware readiness and a graceful shutdown sequence before a public deployment. |
| M5 | Medium | `backend/services/transactionService.js:11–53`, `backend/tests/integration/api.test.js:453–521`. Retries rely on driver defaults with no application request deadline. Atlas failover and uncertain commits are unverified. | Verify isolated Atlas and failure scenarios, add observability and define a latency budget and retry semantics before public rollout. |
| L1 | Low | `backend/utils/generateToken.js:8–16`, `config/env.js:28–38`, `routes/userRoutes.js:12–15`. There is one shared HS256 signing secret, a configurable default eight-hour JWT, and no refresh, logout, issuer or audience convention. | Use TLS and a strong deployment secret. Define a token lifecycle if session persistence, service boundaries, or revocation become requirements. |
| L2 | Low | `backend/package.json:17–25`, `app.js:1–55`, `utils/shiftValidation.js:68–74` and `services/concurrencyService.js:73–77`. Cookie parser is unused and the unit-tested pure overlap predicate duplicates the database predicate. | Remove the unused dependency when convenient. Keep the DB overlap integration case as the authoritative regression test. |
| L3 | Low | `backend/scripts/verifyToken.js:5–42`. The diagnostic CLI expects a bearer token on the command line and prints selected decoded claims. | Use synthetic tokens for this tool or read tokens from stdin to limit exposure through shell history and process listings. |

No vetted route spreads client input into a database selector. Registration/login validate scalar inputs before looking up the email, and shift/assignment writes use explicit fields and validated IDs. Password hashes are excluded by default and removed during serialization. Unexpected database errors return a generic 500. The parser cap is 100 KB, with 400 for malformed JSON and 413 for oversized bodies. The CORS allowlist defaults to `http://localhost:5173`, exposes `Retry-After`, and expects bearer authentication. Deployment-specific CORS, proxy and TLS configuration were not observed. IPv4-mapped IPv6 normalization and native IPv6 /64 grouping were verified by loopback tests. [Express proxy trust guidance](https://expressjs.com/en/guide/behind-proxies/)

The tracked source and reachable history were screened with a redacted credential-pattern check across 106 distinct text file versions. Candidate values were classified as sample placeholders or synthetic test data. A historical `frontend/.env` contained no detected assignments or credential patterns. Current `.env` and named variants are ignored and no real environment files are tracked at HEAD. No real credentials were confirmed in this bounded scan. Files without recognized patterns and inaccessible history are outside that assurance. npm's audit reported zero advisories in the lockfile, which is a point-in-time result.

## F. Automated test results

| Check | Outcome | Failures | Runner skips and limits |
|---|---:|---:|---|
| Clean `npm ci --no-audit --no-fund` in a temporary `git archive HEAD` export | 129 installed | 0 command errors | Used committed manifest and lockfile, without relying on existing node_modules |
| `npm run test:unit` | 11 passed | 0 | 0 |
| `node scripts/validateModels.js` | 16 passed | 0 | 0, in-memory schema checks |
| `node --test <exported-backend>/tests/integration/api.test.js` | 1 suite passed | 0 | 0 runner skips. Replica-set branches exercised, standalone-only assertions outside this run |
| `node <exported-backend>/scripts/verifyModels.js` | 7 indexes passed | 0 | 0 |
| One-off rollback and cleanup probe using `runInTransaction` | Passed | 0 | Checked empty fixture collections and write rollback |
| `npm audit --json` | 0 advisories | 0 command errors | Advisory check of current lockfile |
| Atlas, full browser flow, topology failover, load and standalone HTTP degradation | NOT VERIFIED | — | Not run |

Local Node was `26.14.0`, npm was `11.21.3`. The clean install was confirmed with a real install after a dry run showed that several preinstalled development dependency versions differed from the lockfile. For test isolation, the integration suite's URI was set to a fresh loopback replica set in its own temporary data directory, the configured application database name was distinct, and Node ran outside the app's environment directory. The suite uses generated fixture names and cleanup by tracked shift and user IDs in `backend/tests/integration/api.test.js:10–52,541–554`. It suppresses cleanup errors, so the audit independently checked that test collections were empty after the suite. No application or production records were targeted, and no database was deleted or reset. The isolated process was stopped at the end.

## G. GitHub CI status

- `git status --short --branch`, `git rev-list --left-right --count HEAD...origin/develop`, `git ls-files -u` and `git ls-remote origin refs/heads/develop refs/pull/1/head` confirmed a clean baseline, zero divergence, an empty unresolved-index listing and a live develop head at `b015315`. The second merge parent matches the PR head `a1a49b2`. GitHub returned `merged: true` and the same merge SHA. [Pull request #1](https://github.com/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project/pull/1)
- Backend CI run `48736560133` completed successfully for `b015315`. `.github/workflows/backend-ci.yml:4–36` triggers on pushes to `develop` and `feature/shift-update` and PRs targeting `develop`. Its Ubuntu job uses Node 24, the backend lockfile for the npm cache and `npm ci`. Unit and model commands are ordinary failing steps with no continue-on-error override. [Exact GitHub Actions run](https://github.com/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project/actions/runs/48736560133)
- The workflow references no DB or JWT secrets. It leaves token permissions to repository defaults. It has no MongoDB service, live index check, dependency audit, or integration commands. GitHub's branch endpoint returned `protected: false`; the effective rulesets and a mandatory check were not verified. [GitHub branch endpoint](https://api.github.com/repos/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project/branches/develop)

## H. Frontend API contract

Every protected route takes an `Authorization: Bearer <token>` header. Send `Content-Type: application/json` for request bodies. Listed routes have no supported query parameters. IDs are MongoDB ObjectId strings. Each listed success body is wrapped with `success: true` except plain-text liveness. Routes are mounted in `backend/app.js:38–47`, with handler definitions in `backend/routes/{userRoutes,shiftRoutes,assignmentRoutes}.js`.

| Method and path | Role and purpose | Body / path validation | Success | Relevant endpoint errors |
|---|---|---|---|---|
| GET `/health` | Public liveness | None | 200 text `Server is up and running healthy` | Transport/request errors; no database readiness signal |
| POST `/api/auth/register` | Public STAFF signup | `{name,email,password}`. Name trimmed 2–100, normalized email max 254, password 8–32 characters and max 72 UTF-8 bytes. Supplied role is ignored. | 201 `{message,user}` | 400 invalid/missing input, 409 `EMAIL_REGISTERED` or `DUPLICATE_RESOURCE`, 429 `REGISTER_RATE_LIMITED` |
| POST `/api/auth/login` | Public session entry | `{email,password}` strings. Email normalized. Missing input yields 400, invalid credentials yield 401. | 200 `{message,token,user}` | 400 invalid/missing input, 401 `INVALID_CREDENTIALS`, 429 `LOGIN_RATE_LIMITED` |
| GET `/api/auth/me` | STAFF or MANAGER profile | None | 200 `{message,user}` | Common protected-route errors below |
| POST `/api/shifts` | MANAGER create | Exactly `{shiftName,startTime,endTime}`. Name trimmed 2–100, timestamps include zone, end after start. | 201 `{message,shift}` | 400 invalid fields, range or timestamps |
| GET `/api/shifts` | MANAGER sorted list | None | 200 `{count,shifts}` ordered by start time | Common protected-route errors |
| GET `/api/shifts/:id` | MANAGER detail | Valid `:id` | 200 `{shift}` | 400 invalid ID, 404 `SHIFT_NOT_FOUND` |
| PATCH `/api/shifts/:id` | MANAGER edit | Valid `:id`; nonempty object with a subset of create fields. Merged date range checked. | 200 `{message,shift}` | 400 bad ID, payload or range, 404 `SHIFT_NOT_FOUND`, 409 `SHIFT_ASSIGNMENT_OVERLAP`, transaction 503 |
| DELETE `/api/shifts/:id` | MANAGER delete unassigned shift | Valid `:id` and no linked assignments | 200 `{message,shift}` | 400 bad ID, 404 `SHIFT_NOT_FOUND`, 409 `SHIFT_HAS_ASSIGNMENTS`, transaction 503 |
| POST `/api/assignments` | MANAGER assign STAFF | Exactly `{staffId,shiftId}`, both valid IDs. Server supplies `assignedBy`. | 201 `{message,assignment}`, raw ID references | 400 invalid payload/ID/role, 404 `SHIFT_NOT_FOUND` or `STAFF_NOT_FOUND`, 409 `DUPLICATE_ASSIGNMENT`, `DUPLICATE_RESOURCE` or `ASSIGNMENT_OVERLAP`, transaction 503 |
| GET `/api/assignments` | MANAGER list all | None | 200 `{count,assignments}`, populated records, newest first | Common protected-route errors |
| GET `/api/assignments/my` | STAFF own list | Caller identity derived from token and DB. No staff ID input. | 200 `{count,assignments}`, populated records, newest first | Common protected-route errors, including 403 for MANAGER |
| GET `/api/assignments/:id` | MANAGER detail | Valid `:id` | 200 `{assignment}`, populated record | 400 bad ID, 404 `ASSIGNMENT_NOT_FOUND` |
| DELETE `/api/assignments/:id` | MANAGER remove | Valid `:id` | 200 `{message,assignment}`, raw ID references | 400 bad ID, 404 `ASSIGNMENT_NOT_FOUND` or `SHIFT_NOT_FOUND` for a broken reference, 409 `INVALID_ASSIGNMENT_REFERENCE` for missing staff, transaction 503 |

**JSON shapes.** A user is `{_id,name,email,role}`. A shift contains `{_id,shiftName,startTime,endTime,createdBy,createdAt,updatedAt}` and can include `assignmentVersion`, an internal bookkeeping field. A raw assignment contains `{_id,staffId,shiftId,assignedBy,createdAt,updatedAt}`. Populated responses replace `staffId` with `{_id,name,email,role}` and `shiftId` with `{_id,shiftName,startTime,endTime}`; these populated values can be null when references are broken. `assignedBy` is an ID. After assignment creation or removal, invalidate and reload the populated list or normalize both shapes explicitly. Source evidence is in `backend/controllers/{getCurrentUserController,shiftController,assignmentController}.js`, `models/{user,shift,assignment}.js` and `services/assignmentService.js:77–92`.

**Errors and UI states.** JSON errors have `{success:false,message,code?}`. A DTO should treat `code` as optional, including on unexpected 500s. Common errors include 401 `TOKEN_REQUIRED`, `INVALID_AUTHORIZATION`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `USER_NOT_FOUND` or `INVALID_USER_ROLE`; 403 `INSUFFICIENT_PERMISSIONS`; 400 `INVALID_JSON`; 413 `REQUEST_TOO_LARGE`; 429 `USER_RATE_LIMITED` or `PUBLIC_RATE_LIMITED`; and 503 `RATE_LIMITER_CAPACITY`, `TRANSACTIONS_REQUIRED`, `TRANSACTION_RETRY` or `AUTH_NOT_CONFIGURED` as applicable. Unknown routes return 404 `ROUTE_NOT_FOUND`. Render an empty state when `count` is zero and keep loading state distinct. On 401, clear the client session and reauthenticate. On 403, show the permission state. On 409, present the specific business conflict and refresh if relevant. Observe `Retry-After` in seconds on 429 and limiter saturation. After transport or transaction uncertainty, re-read state before retrying writes. Code references are `backend/middleware/{authMiddleware,roleMiddleware,errorMiddleware,loginRateLimit}.js`, `services/transactionService.js` and `app.js:49–55`.

**Configuration and dates.** Define a public frontend API base URL in the future React project. The repository's frontend environment template is empty, so there is no current variable name to honor. Use the backend's allowed frontend origin for local HTTP development and configure the deployed web origin and HTTPS before browser rollout. Send ISO date-times with `Z` or a numeric UTC offset. Convert a timezone-less date-time input before submission, display in the chosen UI timezone and retain the actual instant for writes. The backend does not store an IANA timezone field. Apply navigation based on `user.role` and query `/me` as needed. There is no refresh or server logout route. Initial logout can clear the token client-side, and expiry can return to login.

## I. Missing requirements and unverified behavior

- **Documented gap.** A manager needs staff discovery for the picker. Existing assignment reads cannot enumerate unassigned staff. A staff member's own profile only identifies the caller.
- **CI and environment.** Replica-set coverage, stored indexes and rollback are not in hosted CI. Atlas connectivity and effective branch/merge gates are unverified as described in B and G.
- **Verification gaps.** Primary failover, retry exhaustion, unknown commit acknowledgement, competing shift deletion, standalone HTTP behavior on this exact run, production proxy/CORS, and browser integration remain unverified. The observed health endpoint is liveness only.
- **Conditional improvements.** Pagination, filtering, refresh tokens, manager ownership and a specific staff lookup path are not prescribed in the current API docs. Decide pagination and filters based on UI scale. Add token refresh or server-side logout only if the session requirements call for it. Avoid inventing endpoints in the frontend.

## J. Prioritized action plan

| Priority | Actions |
|---|---|
| P0 — Critical | No blockers for starting the supported React flows. |
| P1 — High | Before integrating a picker against real backend data, implement and test the manager-only STAFF lookup. Add an isolated replica-set job and require it on `develop` before relying on CI as a merge gate. For Atlas-backed integration, confirm the dedicated test target and exercise the full suite before connecting the frontend to it. |
| P2 — Medium | During frontend integration handle token expiry, conflict states, and retry headers. Align rate-limit deployment configuration, CORS and TLS with the intended ingress. Before production, verify database failure behavior and readiness, measure assignment list/update workload, and decide how to address enumeration. |
| P3 — Low | Remove the unused cookie parser, align the overlap tests with the authoritative DB query and update the diagnostic token tool's input handling. |

**Recommended React order**

1. Establish the API base URL, bearer request wrapper, error normalization and CORS smoke test.
2. Build registration, login, profile validation and role-based routing.
3. Build the staff assignment dashboard with loading, empty, error and timezone handling.
4. Build manager shift list/detail/create/edit/delete with 409 and 503 states.
5. Build manager assignment list/detail/remove. Wire the assignment creation picker once the staff lookup is available.
6. Run end-to-end browser flows against the isolated replica-set-backed API, then the approved Atlas test deployment.

## K. Final readiness decision

**CONDITIONALLY READY.** Start the supported React flows now. The only new backend endpoint needed for the documented manager picker workflow is a STAFF lookup with manager authorization, a minimal response and bounded results. Setup of a transaction-capable test database is required for full workflow integration. No other backend code change is required before starting the supported screens. Production readiness remains conditional on verifying Atlas, CI enforcement and deployment controls.

## L. P1 implementation follow-up

The preceding sections describe the audited `develop` baseline. The P1 implementation is on the local `feature/backend-readiness-p1` branch.

| Finding | Follow-up |
|---|---|
| H1 | Implemented and verified locally. `GET /api/auth/staff` gives authenticated managers a cursor-paged, STAFF-only directory containing `_id` and `name`. Tests cover 401/403, manager access, response fields, bounded results, literal search, empty results and malformed queries. |
| H2 | Implemented in the workflow and exercised locally against an isolated replica set. CI retains the unit and model job, adds API integration and rollback coverage, and verifies all seven persisted indexes. A hosted run on this revision and mandatory branch protection remain unverified. |

The isolated regression run passed 11 unit tests, five integration tests including the parent scenario and its four subtests, 16 model validations and seven persisted index checks. The rollback subtest verified that acknowledged shift and staff writes were both undone. All test fixture collections were empty afterward.

Remaining medium-priority findings are account-enumeration signals (M1), process-local quotas and deployment proxy/ingress controls (M2), unbounded shift and assignment reads (M3), database readiness and graceful shutdown (M4), and Atlas failover and retry behavior (M5). Remaining low-priority findings are JWT lifecycle conventions (L1), the unused cookie-parser dependency and duplicate overlap predicate (L2), and the diagnostic token CLI's argument handling (L3).

The React assignment picker can now use the lookup endpoint. Atlas-backed or public deployment still requires the environment and deployment checks in the baseline audit.

