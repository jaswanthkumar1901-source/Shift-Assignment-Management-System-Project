# Backend security and merge audit

## A. Backend completion matrix

Scope is the FSD-09 constraints in `docs/collection-diagram.md`, the API contract in `backend/README.md`, and the workflows requested in this audit. Remote branch inspection concerns commit `d008a68`. Test results include the uncommitted hardening changes in the isolated feature worktree. Paths in the table are relative to `backend/` unless stated otherwise.

| Phase | Features and implementation | Status | Tests and evidence | Remaining work |
|---|---|---|---|---|
| Initialization and configuration | Startup and database connection in `server.js`, `config/env.js`, `config/db.js`, and `.env.example` | Implemented locally | Locked npm install, environment unit tests, and local connections | Exercise deployed startup, readiness and restricted networking. Liveness currently reports the HTTP process only. |
| Models and indexes | User, Shift and Assignment models in `models/`, constraints in `../docs/collection-diagram.md` | Verified locally | 16 model validation cases and 7 persisted index checks | Verify the same indexes and data consistency in the Atlas test deployment before rollout. The diagram references the wrong SVG path on the feature head. |
| Authentication and JWT | STAFF registration, bcrypt, login, signed HS256 JWT and current profile in `routes/userRoutes.js`, `controllers/*UserController.js`, `services/userServices.js`, `middleware/authMiddleware.js`, `utils/generateToken.js` | Core flow verified locally | Manager and staff login, wrong password, missing/invalid/expired JWT, normalized registration, role injection rejection and profile field checks | Registration reveals duplicate email, login has a timing difference, and browser token lifecycle is unverified. Preserve API compatibility when addressing these. |
| Role authorization | Runtime database role via `middleware/authMiddleware.js`, role guards via `middleware/roleMiddleware.js`, manager and staff boundaries in `routes/` | Verified locally | STAFF denied shift creation/update/deletion and manager assignment routes. Manager denied STAFF-only assignment list. Separate STAFF fixtures cover assignment privacy. | Verify UI route and navigation behavior when the React client exists. |
| Shift management | Manager create/list/detail/update/delete in `routes/shiftRoutes.js`, `controllers/shiftController.js` and `services/shiftService.js` | Verified on local replica set | Valid creation, list/detail, valid patch, forbidden overlap update, deletion restrictions, missing/invalid IDs and standalone 503 | Add pagination when list size or deployment traffic warrants it. |
| Assignment management | Manager assign/list/detail/remove and STAFF self-service in `routes/assignmentRoutes.js`, `controllers/assignmentController.js`, `services/assignmentService.js` and `models/assignment.js` | Verified on local replica set | Duplicate 409, invalid role, missing user/shift, list/detail, self-only visibility and successful removal | Bound list reads, verify production index rollout and test competing deletion and assignment explicitly. |
| Overlap prevention | Half-open interval checks in `services/concurrencyService.js`, invoked by assignment creation and shift update | Verified on local replica set | Overlap rejected, adjacent shifts accepted, conflicting updates rejected, concurrent conflicts return one success and one 409 | Repeat with representative cardinality and latency on Atlas. |
| Transactions and concurrency | Shift and staff write locks via `assignmentVersion`, sequential session operations, driver-managed retry, majority writes and snapshot reads in `services/{concurrencyService,transactionService,shiftService,assignmentService}.js` | Local transaction behavior verified | Standalone 503; replica-set overlap races and successful transactional mutations; error-classification unit tests | No injected rollback, primary failover, or unknown commit acknowledgement test. The installed driver has a 120-second retry window, with no separate application-level latency budget. |
| Input validation | Field allowlists, object IDs, ISO date-times with time zones, password and email constraints and 100 KB JSON parsing in controllers/services, `utils/shiftValidation.js` and `app.js` | Core validation implemented | Unit date cases, invalid shift payloads, unexpected write fields and invalid registration in integration | Broaden parser and boundary coverage. |
| Errors | Central JSON response and duplicate/validation/parser handling in `middleware/errorMiddleware.js` and `utils/httpError.js` | Core responses verified | HTTP 400/401/403/404/409/429/503 and injected lookup failure returning sanitized 500 | Exercise failure during a transactional write and database disconnection under load. |
| Rate limiting | Bounded process-local policies in `middleware/loginRateLimit.js`, `middleware/authMiddleware.js` and `app.js` | Implemented and verified for one process | HTTP quotas, concurrent login admission, reset via controlled time, IPv4/IPv6, capacity and spoofed forwarding headers | Measure production NAT/dashboard traffic. Require shared enforcement before horizontal scaling. |
| Security | JSON limits, origin allowlist, limited forwarded-header trust, bcrypt/JWT and role isolation | Hardened locally | npm audit, HTTP and integration tests | Confirm ingress and TLS configuration, add shared edge abuse controls where appropriate, and address account enumeration separately. |
| Automated testing | `package.json`, `tests/unit/`, `tests/integration/api.test.js` and model verification scripts | Verified locally, CI unverified | See section D | Add GitHub CI with a replica-set test service and make integration coverage visible when a topology omits it. |
| API documentation | `README.md` and `../docs/collection-diagram.md` | README updated | Reviewed response examples and documented standalone behavior | Fix the feature-head ER diagram reference and consider committing an executable API collection. |
| Atlas readiness | `config/db.js`, config validation and transaction service | Pending deployment verification | Local replica verified | Complete section F against a dedicated Atlas test database. |
| React integration readiness | CORS and bearer API in `app.js` and `routes/`; `../frontend/src/services/api.js` is empty on the feature head | API usable, client pending | Browser preflight headers checked via HTTP | Implement API client and role-based flows, handle 401/403/409/429/503, and test dashboard bursts. List endpoints currently return all matching records. |

## B. Rate limiting

The remote feature used one process-local IP map for login, counting all requests toward 10 attempts per 15 minutes. Registration, invalid authorization traffic and authenticated traffic had no rate limit.

The local change uses 5 client-error or in-flight login attempts per 15 minutes per IP, 5 registration requests per hour per IP, 60 rejected-authentication or unmatched API requests per minute per IP and 120 protected requests per minute per verified user ID. Successful login and server errors release their attempt reservations. Fixed windows use bounded, expiring maps. Quota exhaustion returns a consistent 429 and `Retry-After`. At capacity a new key receives 503 with `Retry-After`. Health checks and preflight requests stay outside the limiter. The REST response schemas and successful workflow behavior are preserved.

The repository has no deployment manifest for API replicas and no shared limiter service. Process-local mode supports one API process and clears counters on restart. For a multi-instance deployment, configure shared enforcement at the trusted ingress or use a shared store such as Redis with atomic admission and expiry, and test its outage behavior. The repository makes no multi-instance enforcement claim. Body parser errors on protected routes and cryptographic token verification can occur before the public limiter runs, so enforce connection and request budgets at ingress before exposing those endpoints to significant hostile traffic.

See `backend/README.md` and `backend/.env.example` for configuration, a response example and test commands.

## C. GitHub pull request status

- GitHub returned zero PRs in all states for `feature/shift-update` into `develop`. The CLI was unavailable. The exact REST query and remote PR refs were checked. [GitHub pull request query](https://api.github.com/repos/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project/pulls?state=all&base=develop&head=jaswanthkumar1901-source%3Afeature%2Fshift-update)
- The feature head is `d008a68` and the target head is `62d59d4`. After fetching, the remote target was three commits ahead of the merge base and the feature was one commit ahead. The feature-only commit is `complete backend shift and assignment management APIs`. The separate local feature worktree tracks the same remote commit with zero unpushed commits and has uncommitted hardening, tests and documentation. The original checkout stayed on `develop`. [GitHub comparison](https://github.com/jaswanthkumar1901-source/Shift-Assignment-Management-System-Project/compare/develop...feature%2Fshift-update)
- A three-way Git merge simulation of the fetched remote heads found no conflicts. Remote `develop` also changes the package manifest, lockfile and diagram documentation, so rerun tests against the eventual merge result.
- CI status is unverified. The feature tree contains no GitHub Actions workflow and GitHub rate-limited the unauthenticated checks and commit-status lookups. No PR, hosted CI run or deployment was created during this audit.
- The feature-side diff changes 36 files, with 2,136 insertions and 696 deletions. The paths below are relative to `backend/`.

| Area | Changed remote files |
|---|---|
| Runtime, config and docs | `.env.example`, `README.md`, `app.js`, `config/db.js`, `config/env.js`, `package-lock.json`, `package.json`, `server.js` |
| Controllers | `controllers/assignmentController.js`, `controllers/loginUserController.js`, `controllers/registerUserController.js`, `controllers/shiftController.js` |
| Middleware | `middleware/authMiddleware.js`, `middleware/errorMiddleware.js`, `middleware/loginRateLimit.js`, `middleware/roleMiddleware.js` |
| Models and routes | `models/shift.js`, `models/user.js`, `routes/assignmentRoutes.js`, `routes/shiftRoutes.js`, `routes/userRoutes.js` |
| Services and utilities | `services/assignmentService.js`, `services/concurrencyService.js`, `services/shiftService.js`, `services/transactionService.js`, `services/userServices.js`, `utils/httpError.js`, `utils/shiftValidation.js` |
| Scripts and tests | `scripts/seedManager.js`, `scripts/validateModels.js`, `scripts/verifyModels.js`, `tests/integration/api.test.js`, `tests/unit/env.test.js`, `tests/unit/loginRateLimit.test.js`, `tests/unit/shiftValidation.test.js`, `tests/unit/transactionService.test.js` |

**Proposed PR title**  
Complete shift and assignment workflows and harden backend API rate limiting

**Proposed PR description**

> Completes manager shift and assignment workflows and limits staff access to their own assignments. Uses MongoDB transactions and shared document writes to prevent conflicting assignment and shift updates. Adds bounded single-process login, registration, public API and per-user quotas, with configurable proxy trust and Retry-After responses.
>
> Local verification includes unit tests, standalone failure behavior, replica-set workflows and race checks, persisted model indexes, and npm audit. Atlas and hosted CI verification are pending. Configure a transaction-capable MongoDB deployment for writes and shared abuse enforcement before scaling the API beyond one process.

## D. Test results

| Command and environment | Passed | Failed | Skipped and scope |
|---|---:|---:|---|
| `npm run test:unit` | 11 | 0 | 0 |
| `npm test`, isolated local standalone | 13 Node tests and 16 model cases | 0 | 0 runner skips. Replica-only assertion paths were exercised in the separate replica-set run. |
| `npm test`, temporary isolated local replica set | 12 Node tests and 16 model cases | 0 | 0 |
| `npm run test:models`, isolated local replica set | 7 persisted indexes | 0 | 0 |
| `npm audit` | 0 reported vulnerabilities | 0 command errors | Point-in-time advisory check |
| Atlas, hosted CI, React browser workflows, real production proxy and load | — | — | Untested |

An early run had one failing registration quota test because it set test variables after the limiter module was loaded. The corrected tests ran successfully in both topologies. The replica test used a temporary loopback MongoDB process and distinct data directory. The standalone run used a fresh test-only database name. No development or production records were targeted.

## E. Security findings

| Severity | Finding | Fix or remaining action |
|---|---|---|
| High for multi-instance public deployment | IP budgets are local to each process. A distributed source can also spread attempts across IPs. | Bounded per-IP and user controls are implemented for one instance. Use shared enforcement and an aggregate edge budget before multi-instance exposure. |
| Medium | Incorrect proxy trust can let clients spoof limiter identity or put all clients in the proxy's bucket. | Direct connections ignore forwarded addresses by default. Deploy only with verified proxy addresses and forwarding behavior. Header spoofing with trust disabled is covered by tests. |
| Medium | Public registration signals existing emails through a 409. Login returns the same credential error but skips bcrypt when the email is unknown. | Limiter responses are account-independent. Review a uniform registration flow and constant-work credential failure handling as separate API changes. |
| Medium | Shift and assignment list endpoints fetch all matching documents. Per-user quotas still permit expensive authorized bursts. | Keep the current contract in this change. Add bounded pagination and measure list and shift-update cost with representative data. |
| Medium | Transaction retries use the driver's retry window, and production rollback/failover behavior has no injected test. | Use failure-injection tests and agree on a request latency budget before public rollout. |
| Low | Process restart resets rate counters and capacity can temporarily deny new keys. | Bounded memory, expiry and retry headers are in place. Monitor capacity responses and tune limits against legitimate traffic. |

## F. MongoDB Atlas readiness

Confirm the Atlas cluster topology, supported MongoDB version, TLS connectivity and allowlisted ingress for the running API. Use a least-privilege database user and deployment secrets, with a separate test database and isolated credentials. Verify all seven indexes, staff registration and authentication, concurrent assignment and update behavior, adjacent and overlapping shifts, rejection of deleting assigned shifts, transaction rollback, and behavior during primary failover or a lost commit acknowledgement. Test application startup and request latency with realistic data, then verify readiness checks. The local replica-set tests passed. Atlas connectivity, failover and concurrency remain unverified. [MongoDB transaction requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

## G. Final recommendation

**NOT READY TO MERGE.** Local test coverage verifies core workflows and the single-process hardening. Submit the combined change for review on a PR, run CI against the merge result, and verify the transaction-dependent flows in the intended Atlas test deployment. If deployment will use more than one API instance, shared rate limiting is an additional rollout gate.
