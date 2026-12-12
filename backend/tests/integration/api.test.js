require("dotenv").config({ quiet: true });

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const testMongoUri = process.env.TEST_MONGO_URI;
const requireReplicaSet = process.env.REQUIRE_TEST_REPLICA_SET === "1";
const skipReason = testMongoUri || requireReplicaSet
    ? false
    : "Set TEST_MONGO_URI to a separate database whose name contains 'test'";

const getDatabaseName = (uri) =>
    decodeURIComponent(new URL(uri).pathname.replace(/^\/+/, "").split("/")[0]);

test("isolated API integration and transaction safety", { skip: skipReason }, async (t) => {
    assert.ok(testMongoUri, "TEST_MONGO_URI is required for replica-set integration tests");
    process.env.REGISTER_RATE_LIMIT_MAX = "10";
    const app = require("../../app");
    const User = require("../../models/user");
    const Shift = require("../../models/shift");
    const Assignment = require("../../models/assignment");
    const productionUri = process.env.MONGO_URI;

    const testDatabaseName = getDatabaseName(testMongoUri);
    if (!/test/i.test(testDatabaseName)) {
        throw new Error("TEST_MONGO_URI must target a database with 'test' in its name");
    }
    if (productionUri &&
        getDatabaseName(productionUri).toLowerCase() === testDatabaseName.toLowerCase()) {
        throw new Error("TEST_MONGO_URI must not target the configured application database");
    }

    const userIds = [];
    const shiftIds = [];
    let server;

    try {
        try {
            await mongoose.connect(testMongoUri, { serverSelectionTimeoutMS: 5000 });
        } catch (error) {
            throw new Error(`Isolated test database connection failed (${error.name})`);
        }

        const topology = mongoose.connection.client.topology.description.type;
        const supportsTransactions = [
            "ReplicaSetWithPrimary",
            "Sharded",
            "LoadBalanced"
        ].includes(topology);

        if (requireReplicaSet) {
            assert.equal(topology, "ReplicaSetWithPrimary", "CI requires a replica set with a primary");
        }
        await Promise.all([User.init(), Shift.init(), Assignment.init()]);

        server = app.listen(0, "127.0.0.1");
        await new Promise((resolve, reject) => {
            server.once("listening", resolve);
            server.once("error", reject);
        });
        const address = server.address();
        const baseUrl = `http://127.0.0.1:${address.port}`;

        const health = await fetch(`${baseUrl}/health`);
        assert.equal(health.status, 200);
        assert.equal(await health.text(), "Server is up and running healthy");

        const preflight = await fetch(`${baseUrl}/api/shifts`, {
            method: "OPTIONS",
            headers: {
                Origin: "http://localhost:5173",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "authorization,content-type"
            }
        });
        assert.equal(preflight.status, 204);
        assert.equal(
            preflight.headers.get("access-control-allow-origin"),
            "http://localhost:5173"
        );

        const request = async (path, { method = "GET", token, body } = {}) => {
            const headers = {};
            if (token) {
                headers.Authorization = `Bearer ${token}`;
            }
            if (body !== undefined) {
                headers["Content-Type"] = "application/json";
            }

            const response = await fetch(`${baseUrl}${path}`, {
                method,
                headers,
                body: body === undefined ? undefined : JSON.stringify(body)
            });
            return {
                status: response.status,
                body: await response.json()
            };
        };

        const suffix = crypto.randomUUID();
        const managerEmail = `manager-${suffix}@example.test`;
        const password = "Isolated-Test-Password-42";
        const lookupPrefix = `Picker [${suffix}]`;
        const manager = await User.create({
            name: `${lookupPrefix} Manager`,
            email: managerEmail,
            passwordHash: await bcrypt.hash(password, 10),
            role: "MANAGER"
        });
        userIds.push(manager._id);

        assert.equal((await request("/api/auth/register", {
            method: "POST",
            body: { email: `invalid-${suffix}@example.test`, password }
        })).status, 400);
        assert.equal((await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Invalid Staff",
                email: `invalid-password-${suffix}@example.test`,
                password: "short"
            }
        })).status, 400);

        const managerLogin = await request("/api/auth/login", {
            method: "POST",
            body: { email: managerEmail, password }
        });
        assert.equal(managerLogin.status, 200);
        const managerToken = managerLogin.body.token;
        assert.equal(managerLogin.body.user.role, "MANAGER");

        const staffRegistration = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Test Staff One",
                email: `staff-one-${suffix}@example.test`,
                password,
                role: "MANAGER"
            }
        });
        assert.equal(staffRegistration.status, 201);
        assert.equal(staffRegistration.body.user.role, "STAFF");
        userIds.push(staffRegistration.body.user._id);

        const duplicateRegistration = await request("/api/auth/register", {
            method: "POST",
            body: {
                name: "Test Staff One",
                email: `staff-one-${suffix}@example.test`,
                password
            }
        });
        assert.equal(duplicateRegistration.status, 409);

        assert.equal((await request("/api/auth/login", {
            method: "POST",
            body: {
                email: `staff-one-${suffix}@example.test`,
                password: "Incorrect-Password"
            }
        })).status, 401);

        const staffLogin = await request("/api/auth/login", {
            method: "POST",
            body: {
                email: `staff-one-${suffix}@example.test`,
                password
            }
        });
        assert.equal(staffLogin.status, 200);
        const staffToken = staffLogin.body.token;
        assert.equal(staffLogin.body.user.role, "STAFF");

        const currentUser = await request("/api/auth/me", { token: staffToken });
        assert.equal(currentUser.status, 200);
        assert.equal(Object.prototype.hasOwnProperty.call(currentUser.body.user, "passwordHash"), false);
        assert.equal((await request("/api/auth/me")).status, 401);
        assert.equal((await request("/api/auth/me", {
            token: "invalid-token"
        })).status, 401);

        const expiredToken = jwt.sign(
            { userId: String(staffRegistration.body.user._id) },
            process.env.JWT_SECRET,
            { algorithm: "HS256", expiresIn: -1 }
        );
        assert.equal((await request("/api/auth/me", { token: expiredToken })).status, 401);

        await t.test("staff lookup requires MANAGER authorization", async () => {
            const anonymous = await request("/api/auth/staff");
            assert.equal(anonymous.status, 401);
            assert.equal(anonymous.body.code, "TOKEN_REQUIRED");

            const staffRequest = await request("/api/auth/staff", { token: staffToken });
            assert.equal(staffRequest.status, 403);
            assert.equal(staffRequest.body.code, "INSUFFICIENT_PERMISSIONS");
        });

        await t.test("staff lookup filters by role and literal name, paginates, and returns only IDs and names", async () => {
            const expected = [];
            for (const label of ["First", "Second"]) {
                const _id = new mongoose.Types.ObjectId();
                const name = `${lookupPrefix} ${label}`;
                userIds.push(_id);
                await User.create({
                    _id,
                    name,
                    email: `${label.toLowerCase()}-lookup-${suffix}@example.test`,
                    passwordHash: manager.passwordHash,
                    role: "STAFF"
                });
                expected.push({ _id: String(_id), name });
            }

            const params = new URLSearchParams({
                search: lookupPrefix.toUpperCase(),
                limit: "1"
            });
            const first = await request(`/api/auth/staff?${params}`, { token: managerToken });
            assert.equal(first.status, 200);
            assert.deepEqual(first.body, {
                success: true, count: 1, staff: [expected[0]], nextCursor: expected[0]._id
            });

            params.set("after", first.body.nextCursor);
            const second = await request(`/api/auth/staff?${params}`, { token: managerToken });
            assert.equal(second.status, 200);
            assert.deepEqual(second.body, {
                success: true, count: 1, staff: [expected[1]], nextCursor: null
            });

            params.delete("after");
            params.set("search", `.*${lookupPrefix}`);
            const empty = await request(`/api/auth/staff?${params}`, { token: managerToken });
            assert.equal(empty.status, 200);
            assert.deepEqual(empty.body, {
                success: true, count: 0, staff: [], nextCursor: null
            });
        });

        await t.test("staff lookup rejects invalid query parameters", async () => {
            for (const query of [
                "limit=0", "limit=51", "limit=1&limit=2", "search=%20",
                "search=one&search=two", "search=" + "x".repeat(101), "after=bad", "role=MANAGER"
            ]) {
                const result = await request(`/api/auth/staff?${query}`, { token: managerToken });
                assert.equal(result.status, 400, query);
                assert.equal(result.body.code, "INVALID_STAFF_QUERY");
            }
        });

        const shiftPayload = (shiftName, startTime, endTime) => ({
            shiftName,
            startTime,
            endTime
        });
        const createShift = async (payload) => {
            const result = await request("/api/shifts", {
                method: "POST",
                token: managerToken,
                body: payload
            });
            if (result.status === 201) {
                shiftIds.push(result.body.shift._id);
            }
            return result;
        };

        const invalidDate = await createShift(shiftPayload(
            "Invalid Date",
            "2032-02-31T09:00:00Z",
            "2032-02-31T13:00:00Z"
        ));
        assert.equal(invalidDate.status, 400);

        const shortName = await createShift(shiftPayload(
            "X",
            "2032-01-10T09:00:00Z",
            "2032-01-10T13:00:00Z"
        ));
        assert.equal(shortName.status, 400);

        const massAssignmentAttempt = await createShift({
            ...shiftPayload("Morning Shift", "2032-01-10T09:00:00Z", "2032-01-10T13:00:00Z"),
            createdBy: String(manager._id)
        });
        assert.equal(massAssignmentAttempt.status, 400);

        const shiftA = await createShift(shiftPayload(
            "Morning Shift",
            "2032-01-10T09:00:00Z",
            "2032-01-10T13:00:00Z"
        ));
        const shiftB = await createShift(shiftPayload(
            "Overlapping Shift",
            "2032-01-10T12:00:00Z",
            "2032-01-10T16:00:00Z"
        ));
        const shiftC = await createShift(shiftPayload(
            "Adjacent Shift",
            "2032-01-10T13:00:00Z",
            "2032-01-10T17:00:00Z"
        ));
        const shiftD = await createShift(shiftPayload(
            "Late Shift",
            "2032-01-10T20:00:00Z",
            "2032-01-10T21:00:00Z"
        ));
        const shiftE = await createShift(shiftPayload(
            "Evening Shift",
            "2032-01-10T22:00:00Z",
            "2032-01-10T23:00:00Z"
        ));
        const shiftF = await createShift(shiftPayload(
            "Unassigned Shift",
            "2032-01-11T00:00:00Z",
            "2032-01-11T01:00:00Z"
        ));
        for (const result of [shiftA, shiftB, shiftC, shiftD, shiftE, shiftF]) {
            assert.equal(result.status, 201);
        }

        await t.test("transaction rolls back acknowledged writes on failure", {
            skip: !supportsTransactions
        }, async () => {
            const { runInTransaction } = require("../../services/transactionService");
            const failure = new Error("Intentional transaction failure");
            const shiftId = shiftA.body.shift._id;
            const staffId = staffRegistration.body.user._id;
            const previousShift = await Shift.findById(shiftId).lean();
            const previousStaff = await User.findById(staffId).lean();

            await assert.rejects(runInTransaction(async session => {
                const shiftWrite = await Shift.updateOne(
                    { _id: shiftId }, { $inc: { assignmentVersion: 1 } }, { session }
                );
                const staffWrite = await User.updateOne(
                    { _id: staffId }, { $inc: { assignmentVersion: 1 } }, { session }
                );
                assert.equal(shiftWrite.modifiedCount, 1);
                assert.equal(staffWrite.modifiedCount, 1);
                const shiftInTransaction = await Shift.findById(shiftId).session(session).lean();
                const staffInTransaction = await User.findById(staffId).session(session).lean();
                assert.equal(shiftInTransaction.assignmentVersion, previousShift.assignmentVersion + 1);
                assert.equal(staffInTransaction.assignmentVersion, previousStaff.assignmentVersion + 1);
                throw failure;
            }), error => error === failure);

            assert.deepEqual(await Shift.findById(shiftId).lean(), previousShift);
            assert.deepEqual(await User.findById(staffId).lean(), previousStaff);
        });

        assert.equal((await request("/api/shifts", { token: staffToken })).status, 403);
        assert.equal((await request("/api/shifts")).status, 401);
        assert.equal((await request("/api/shifts/not-an-id", {
            token: managerToken
        })).status, 400);
        assert.equal((await request(`/api/shifts/${new mongoose.Types.ObjectId()}`, {
            token: managerToken
        })).status, 404);
        assert.equal((await request("/api/shifts", {
            token: managerToken
        })).body.count, 6);

        assert.equal((await request(`/api/shifts/${shiftA.body.shift._id}`, {
            token: managerToken
        })).body.shift._id, shiftA.body.shift._id);
        for (const method of ["PATCH", "DELETE"]) {
            assert.equal((await request(`/api/shifts/${shiftA.body.shift._id}`, {
                method,
                token: staffToken
            })).status, 403);
        }

        const invalidPatch = await request(`/api/shifts/${shiftA.body.shift._id}`, {
            method: "PATCH",
            token: managerToken,
            body: { startTime: "2032-02-31T09:00:00Z" }
        });
        assert.equal(invalidPatch.status, 400);
        assert.equal((await request("/api/shifts/not-an-id", {
            method: "DELETE",
            token: managerToken
        })).status, 400);
        assert.equal((await request(`/api/shifts/${new mongoose.Types.ObjectId()}`, {
            method: "DELETE",
            token: managerToken
        })).status, 404);

        const namePatch = await request(`/api/shifts/${shiftA.body.shift._id}`, {
            method: "PATCH",
            token: managerToken,
            body: { shiftName: "Morning Shift Updated" }
        });
        assert.equal(namePatch.status, supportsTransactions ? 200 : 503);
        if (!supportsTransactions) {
            assert.equal(namePatch.body.code, "TRANSACTIONS_REQUIRED");
        }

        const emptyMyAssignments = await request("/api/assignments/my", {
            token: staffToken
        });
        assert.equal(emptyMyAssignments.status, 200);
        assert.equal(emptyMyAssignments.body.count, 0);
        assert.equal((await request("/api/assignments/my", {
            token: managerToken
        })).status, 403);
        assert.equal((await request("/api/assignments", {
            token: staffToken
        })).status, 403);
        assert.equal((await request("/api/assignments", {
            token: managerToken
        })).status, 200);
        assert.equal((await request(`/api/assignments/${new mongoose.Types.ObjectId()}`, {
            token: managerToken
        })).status, 404);
        assert.equal((await request("/api/assignments", {
            method: "POST",
            token: managerToken,
            body: {
                staffId: staffRegistration.body.user._id,
                shiftId: shiftA.body.shift._id,
                assignedBy: manager._id.toString()
            }
        })).status, 400);

        const assign = (staffId, shiftId) => request("/api/assignments", {
            method: "POST",
            token: managerToken,
            body: { staffId, shiftId }
        });

        const assignmentAttempt = await assign(
            staffRegistration.body.user._id,
            shiftA.body.shift._id
        );

        if (!supportsTransactions) {
            assert.equal(assignmentAttempt.status, 503);
            assert.equal(assignmentAttempt.body.code, "TRANSACTIONS_REQUIRED");

            const deleteAttempt = await request(`/api/shifts/${shiftF.body.shift._id}`, {
                method: "DELETE",
                token: managerToken
            });
            assert.equal(deleteAttempt.status, 503);
            assert.equal(deleteAttempt.body.code, "TRANSACTIONS_REQUIRED");

            await t.test("transaction-dependent operations fail closed on standalone MongoDB", () => {
                assert.equal(topology, "Single");
                assert.equal(assignmentAttempt.body.success, false);
                assert.equal(deleteAttempt.body.success, false);
            });
        } else {
            assert.equal(assignmentAttempt.status, 201);
            const firstAssignmentId = assignmentAttempt.body.assignment._id;

            assert.equal((await assign(
                staffRegistration.body.user._id,
                shiftA.body.shift._id
            )).status, 409);
            assert.equal((await assign(
                staffRegistration.body.user._id,
                shiftB.body.shift._id
            )).status, 409);

            const adjacentAssignment = await assign(
                staffRegistration.body.user._id,
                shiftC.body.shift._id
            );
            assert.equal(adjacentAssignment.status, 201);

            const overlapPatch = await request(`/api/shifts/${shiftC.body.shift._id}`, {
                method: "PATCH",
                token: managerToken,
                body: {
                    startTime: "2032-01-10T12:30:00Z",
                    endTime: "2032-01-10T17:00:00Z"
                }
            });
            assert.equal(overlapPatch.status, 409);

            const assignments = await request("/api/assignments", {
                token: managerToken
            });
            assert.equal(assignments.status, 200);
            assert.equal(assignments.body.count, 2);

            const myAssignments = await request("/api/assignments/my", {
                token: staffToken
            });
            assert.equal(myAssignments.body.count, 2);
            assert.equal((await request(
                `/api/assignments/${firstAssignmentId}`,
                { token: staffToken }
            )).status, 403);
            assert.equal((await request(
                `/api/assignments/${firstAssignmentId}`,
                { token: managerToken }
            )).status, 200);
            assert.equal((await request("/api/assignments/not-an-id", {
                token: managerToken
            })).status, 400);

            assert.equal((await request(`/api/shifts/${shiftA.body.shift._id}`, {
                method: "DELETE",
                token: managerToken
            })).status, 409);

            assert.equal((await request(`/api/assignments/${firstAssignmentId}`, {
                method: "DELETE",
                token: managerToken
            })).status, 200);

            assert.equal((await assign(
                manager._id.toString(),
                shiftA.body.shift._id
            )).status, 400);
            assert.equal((await assign(
                new mongoose.Types.ObjectId().toString(),
                shiftA.body.shift._id
            )).status, 404);
            assert.equal((await assign(
                staffRegistration.body.user._id,
                new mongoose.Types.ObjectId().toString()
            )).status, 404);

            assert.equal((await request(`/api/shifts/${shiftF.body.shift._id}`, {
                method: "DELETE",
                token: managerToken
            })).status, 200);
            assert.equal((await request(`/api/shifts/${shiftF.body.shift._id}`, {
                token: managerToken
            })).status, 404);

            const staffTwoRegistration = await request("/api/auth/register", {
                method: "POST",
                body: {
                    name: "Test Staff Two",
                    email: `staff-two-${suffix}@example.test`,
                    password
                }
            });
            assert.equal(staffTwoRegistration.status, 201);
            userIds.push(staffTwoRegistration.body.user._id);

            const concurrentAssignments = await Promise.all([
                assign(staffTwoRegistration.body.user._id, shiftA.body.shift._id),
                assign(staffTwoRegistration.body.user._id, shiftB.body.shift._id)
            ]);
            assert.deepEqual(concurrentAssignments.map(result => result.status).sort(), [201, 409]);
            assert.equal(concurrentAssignments.find(result => result.status === 409).body.code, "ASSIGNMENT_OVERLAP");
            const concurrentStored = await Assignment.find({
                staffId: staffTwoRegistration.body.user._id
            }).lean();
            assert.equal(concurrentStored.length, 1);
            const staffOneAssignmentsAfterConcurrentWrite = await request(
                "/api/assignments/my",
                { token: staffToken }
            );
            assert.equal(staffOneAssignmentsAfterConcurrentWrite.body.count, 1);
            assert.ok(staffOneAssignmentsAfterConcurrentWrite.body.assignments.every(
                item => item.staffId._id === staffRegistration.body.user._id
            ));

            const staffThreeRegistration = await request("/api/auth/register", {
                method: "POST",
                body: {
                    name: "Test Staff Three",
                    email: `staff-three-${suffix}@example.test`,
                    password
                }
            });
            assert.equal(staffThreeRegistration.status, 201);
            userIds.push(staffThreeRegistration.body.user._id);
            assert.equal((await assign(
                staffThreeRegistration.body.user._id,
                shiftD.body.shift._id
            )).status, 201);

            const assignmentVsUpdate = await Promise.all([
                assign(staffThreeRegistration.body.user._id, shiftE.body.shift._id),
                request(`/api/shifts/${shiftE.body.shift._id}`, {
                    method: "PATCH",
                    token: managerToken,
                    body: {
                        startTime: "2032-01-10T20:30:00Z",
                        endTime: "2032-01-10T21:30:00Z"
                    }
                })
            ]);

            const concurrentStaffAssignments = await Assignment.find({
                staffId: staffThreeRegistration.body.user._id
            }).populate("shiftId").lean();
            for (let first = 0; first < concurrentStaffAssignments.length; first += 1) {
                for (let second = first + 1; second < concurrentStaffAssignments.length; second += 1) {
                    const firstShift = concurrentStaffAssignments[first].shiftId;
                    const secondShift = concurrentStaffAssignments[second].shiftId;
                    assert.equal(
                        firstShift.startTime < secondShift.endTime &&
                        firstShift.endTime > secondShift.startTime,
                        false
                    );
                }
            }
            const [assignmentResult, updateResult] = assignmentVsUpdate;
            if (assignmentResult.status === 201) {
                assert.equal(updateResult.status, 409);
                assert.equal(updateResult.body.code, "SHIFT_ASSIGNMENT_OVERLAP");
            } else {
                assert.equal(updateResult.status, 200);
                assert.equal(assignmentResult.status, 409);
                assert.equal(assignmentResult.body.code, "ASSIGNMENT_OVERLAP");
            }

            assert.equal((await request(`/api/assignments/${adjacentAssignment.body.assignment._id}`, {
                method: "DELETE",
                token: managerToken
            })).status, 200);
        }

        const rateLimitResponses = [];
        for (let attempt = 0; attempt < 11; attempt += 1) {
            rateLimitResponses.push(await request("/api/auth/login", {
                method: "POST",
                body: {
                    email: `unknown-${suffix}@example.test`,
                    password
                }
            }));
        }
        assert.equal(rateLimitResponses.at(-1).status, 429);
    } finally {
        if (userIds.length > 0) {
            await Assignment.deleteMany({ staffId: { $in: userIds } }).catch(() => {});
        }
        if (shiftIds.length > 0) {
            await Assignment.deleteMany({ shiftId: { $in: shiftIds } }).catch(() => {});
            await Shift.deleteMany({ _id: { $in: shiftIds } }).catch(() => {});
        }
        if (userIds.length > 0) {
            await User.deleteMany({ _id: { $in: userIds } }).catch(() => {});
        }
        if (server) {
            await new Promise(resolve => server.close(resolve));
        }
        await mongoose.disconnect().catch(() => {});
    }
});
