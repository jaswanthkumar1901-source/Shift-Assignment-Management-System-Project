const test = require("node:test");
const assert = require("node:assert/strict");

const {
    isTransactionUnsupportedError,
    isRetryableTransactionError
} = require("../../services/transactionService");

test("standalone MongoDB transaction errors are recognized", () => {
    assert.equal(
        isTransactionUnsupportedError({
            code: 20,
            message: "Transaction numbers are only allowed on a replica set member or mongos"
        }),
        true
    );
    assert.equal(
        isTransactionUnsupportedError({
            message: "This MongoDB deployment does not support retryable writes"
        }),
        true
    );
    assert.equal(isTransactionUnsupportedError(new Error("unrelated failure")), false);
});

test("transient transaction errors can be distinguished for a controlled retry response", () => {
    assert.equal(
        isRetryableTransactionError({
            hasErrorLabel: label => label === "TransientTransactionError"
        }),
        true
    );
    assert.equal(isRetryableTransactionError({ code: 112 }), true);
    assert.equal(isRetryableTransactionError(new Error("unrelated failure")), false);
});
