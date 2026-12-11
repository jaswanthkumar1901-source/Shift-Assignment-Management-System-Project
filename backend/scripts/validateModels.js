const mongoose = require("mongoose");
const assert = require("node:assert/strict");

const User = require("../models/user");
const Shift = require("../models/shift");
const Assignment = require("../models/assignment");

let passed = 0;
let failed = 0;

// Asynchronous test runner
const test = async (name, callback) => {
    try {
        await callback();

        passed++;
        console.log(`PASS: ${name}`);

    } catch (error) {
        failed++;
        console.error(`FAIL: ${name}`);
        console.error(error.message);
    }
};

// Sample IDs
const managerId = new mongoose.Types.ObjectId();
const staffId = new mongoose.Types.ObjectId();
const shiftId = new mongoose.Types.ObjectId();

// Sample user
const userData = {
    name: "Test User",
    email: "test@example.com",
    passwordHash: "sample-password-hash",
    role: "STAFF"
};

// Sample shift
const shiftData = {
    shiftName: "Morning Shift",
    startTime: new Date("2026-12-10T09:00:00+05:30"),
    endTime: new Date("2026-12-10T13:00:00+05:30"),
    createdBy: managerId
};

// Sample assignment
const assignmentData = {
    staffId,
    shiftId,
    assignedBy: managerId
};

// Helper function for invalid documents
const expectValidationError = async (document, field) => {
    await assert.rejects(
        () => document.validate(),
        (error) => {
            return (
                error instanceof mongoose.Error.ValidationError &&
                Boolean(error.errors[field])
            );
        }
    );
};

const runTests = async () => {

    // USER MODEL TESTS

    console.log("\n--- USER MODEL TESTS ---");

    await test("T01: Valid staff user", async () => {
        const user = new User(userData);
        await user.validate();
    });

    await test("T02: Valid manager user", async () => {
        const user = new User({
            ...userData,
            role: "MANAGER"
        });

        await user.validate();
    });

    await test("T03: Missing user name", async () => {
        const user = new User({
            ...userData,
            name: undefined
        });

        await expectValidationError(user, "name");
    });

    await test("T04: Invalid user role", async () => {
        const user = new User({
            ...userData,
            role: "ADMIN"
        });

        await expectValidationError(user, "role");
    });

    await test("T05: Missing password hash", async () => {
        const user = new User({
            ...userData,
            passwordHash: undefined
        });

        await expectValidationError(user, "passwordHash");
    });

    await test("T06: Default role is STAFF", async () => {
        const user = new User({
            ...userData,
            role: undefined
        });

        await user.validate();
        assert.equal(user.role, "STAFF");
    });

    await test("T15: User name shorter than minimum", async () => {
        const user = new User({
            ...userData,
            name: "A"
        });

        await expectValidationError(user, "name");
    });

    // SHIFT MODEL TESTS

    console.log("\n--- SHIFT MODEL TESTS ---");

    await test("T07: Valid shift timings", async () => {
        const shift = new Shift(shiftData);
        await shift.validate();
    });

    await test("T08: End time before start time", async () => {
        const shift = new Shift({
            ...shiftData,
            endTime: new Date("2026-12-10T08:00:00+05:30")
        });

        await expectValidationError(shift, "endTime");
    });

    await test("T09: Equal start and end time", async () => {
        const shift = new Shift({
            ...shiftData,
            endTime: shiftData.startTime
        });

        await expectValidationError(shift, "endTime");
    });

    await test("T10: Missing shift creator", async () => {
        const shift = new Shift({
            ...shiftData,
            createdBy: undefined
        });

        await expectValidationError(shift, "createdBy");
    });

    await test("T16: Shift name shorter than minimum", async () => {
        const shift = new Shift({
            ...shiftData,
            shiftName: "A"
        });

        await expectValidationError(shift, "shiftName");
    });

    // ASSIGNMENT MODEL TESTS

    console.log("\n--- ASSIGNMENT MODEL TESTS ---");

    await test("T11: Valid assignment", async () => {
        const assignment = new Assignment(assignmentData);
        await assignment.validate();
    });

    await test("T12: Missing staff ID", async () => {
        const assignment = new Assignment({
            ...assignmentData,
            staffId: undefined
        });

        await expectValidationError(assignment, "staffId");
    });

    await test("T13: Missing shift ID", async () => {
        const assignment = new Assignment({
            ...assignmentData,
            shiftId: undefined
        });

        await expectValidationError(assignment, "shiftId");
    });

    await test("T14: Missing assignedBy", async () => {
        const assignment = new Assignment({
            ...assignmentData,
            assignedBy: undefined
        });

        await expectValidationError(assignment, "assignedBy");
    });

    // FINAL RESULT

    console.log("\n--- TEST SUMMARY ---");
    console.log(`Total tests: ${passed + failed}`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);

    if (failed > 0) {
        process.exitCode = 1;
    }
};

runTests().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});