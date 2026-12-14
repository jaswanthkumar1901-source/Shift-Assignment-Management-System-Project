require("dotenv").config({ quiet: true });

const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/user");
const Shift = require("../models/shift");
const Assignment = require("../models/assignment");

const requiredIndexes = [
    {
        name: "users",
        model: User,
        indexes: [
            { name: "email_1", key: { email: 1 }, unique: true },
            { name: "role_1", key: { role: 1 } }
        ]
    },
    {
        name: "shifts",
        model: Shift,
        indexes: [
            { name: "startTime_1_endTime_1", key: { startTime: 1, endTime: 1 } },
            { name: "createdBy_1", key: { createdBy: 1 } }
        ]
    },
    {
        name: "assignments",
        model: Assignment,
        indexes: [
            {
                name: "staffId_1_shiftId_1",
                key: { staffId: 1, shiftId: 1 },
                unique: true
            },
            { name: "shiftId_1", key: { shiftId: 1 } },
            { name: "assignedBy_1", key: { assignedBy: 1 } }
        ]
    }
];

const sameKey = (actual, expected) =>
    JSON.stringify(actual) === JSON.stringify(expected);

const verifyIndexes = async () => {
    let failed = false;

    try {
        await connectDB();

        for (const collection of requiredIndexes) {
            const actualIndexes = await collection.model.collection.indexes();

            for (const expected of collection.indexes) {
                const actual = actualIndexes.find(index => index.name === expected.name);
                const valid = actual &&
                    sameKey(actual.key, expected.key) &&
                    Boolean(actual.unique) === Boolean(expected.unique);

                console.log(`${valid ? "PASS" : "FAIL"}: ${collection.name}.${expected.name}`);
                if (!valid) {
                    failed = true;
                }
            }
        }

        if (failed) {
            process.exitCode = 1;
        } else {
            console.log("All required database indexes are present");
        }
    } catch (error) {
        console.error("Index verification failed:", error.name || "Error");
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect().catch(() => {});
    }
};

verifyIndexes();
