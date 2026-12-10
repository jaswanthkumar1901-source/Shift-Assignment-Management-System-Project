const test = require("node:test");
const assert = require("node:assert/strict");
const validateEnvironment = require("../../config/env");

const validEnvironment = {
    MONGO_URI: "mongodb://127.0.0.1:27017/example",
    JWT_SECRET: "a".repeat(32),
    JWT_EXPIRES_IN: "8h",
    PORT: "3000"
};

test("startup configuration accepts valid required settings", () => {
    assert.doesNotThrow(() => validateEnvironment(validEnvironment));
});

test("startup configuration rejects missing and weak JWT secrets", () => {
    assert.throws(
        () => validateEnvironment({ ...validEnvironment, JWT_SECRET: "" }),
        /Missing required environment variables/
    );
    assert.throws(
        () => validateEnvironment({ ...validEnvironment, JWT_SECRET: "short" }),
        /at least 32 bytes/
    );
});

test("startup configuration rejects invalid ports and token expiries", () => {
    assert.throws(
        () => validateEnvironment({ ...validEnvironment, PORT: "70000" }),
        /PORT must be an integer/
    );
    assert.throws(
        () => validateEnvironment({ ...validEnvironment, JWT_EXPIRES_IN: "invalid" }),
        /JWT_EXPIRES_IN is invalid/
    );
});
