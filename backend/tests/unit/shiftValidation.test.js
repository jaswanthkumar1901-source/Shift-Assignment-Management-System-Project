const test = require("node:test");
const assert = require("node:assert/strict");

const {
    isValidShiftName,
    parseIsoDateTime,
    intervalsOverlap
} = require("../../utils/shiftValidation");

test("shift names are trimmed and must contain 2 to 100 characters", () => {
    assert.equal(isValidShiftName(" Morning "), "Morning");
    assert.equal(isValidShiftName("X"), null);
    assert.equal(isValidShiftName(" ".repeat(2)), null);
    assert.equal(isValidShiftName("A".repeat(101)), null);
    assert.equal(isValidShiftName(42), null);
});

test("ISO date-time validation requires a real calendar date and timezone", () => {
    assert.ok(parseIsoDateTime("2024-02-29T09:00:00Z") instanceof Date);
    assert.ok(parseIsoDateTime("2026-12-10T09:00+05:30") instanceof Date);
    assert.equal(parseIsoDateTime("2026-02-31T09:00:00Z"), null);
    assert.equal(parseIsoDateTime("2026-12-10T09:00:00"), null);
    assert.equal(parseIsoDateTime("2026-12-10T25:00:00Z"), null);
});

test("adjacent shifts do not overlap", () => {
    const existingStart = new Date("2026-12-10T09:00:00Z");
    const existingEnd = new Date("2026-12-10T13:00:00Z");
    const adjacentStart = new Date("2026-12-10T13:00:00Z");
    const adjacentEnd = new Date("2026-12-10T17:00:00Z");

    assert.equal(
        intervalsOverlap(existingStart, existingEnd, adjacentStart, adjacentEnd),
        false
    );
    assert.equal(
        intervalsOverlap(
            existingStart,
            existingEnd,
            new Date("2026-12-10T12:59:00Z"),
            adjacentEnd
        ),
        true
    );
});
