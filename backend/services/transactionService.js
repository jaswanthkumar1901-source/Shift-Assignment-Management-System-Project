const mongoose = require("mongoose");
const HttpError = require("../utils/httpError");

const isTransactionUnsupportedError = (error) =>
    error?.code === 20 ||
    error?.codeName === "IllegalOperation" ||
    /Transaction numbers are only allowed|does not support transactions|transactions are not supported|deployment does not support retryable writes/i
        .test(error?.message || "");

const isRetryableTransactionError = (error) =>
    error?.hasErrorLabel?.("TransientTransactionError") ||
    error?.hasErrorLabel?.("UnknownTransactionCommitResult") ||
    error?.code === 112 ||
    error?.name === "MongoServerSelectionError" ||
    error?.name === "MongoNetworkError";

const runInTransaction = async (operation) => {
    const session = await mongoose.startSession();

    try {
        let result;
        await session.withTransaction(async () => {
            result = await operation(session);
        }, {
            readPreference: "primary",
            readConcern: { level: "snapshot" },
            writeConcern: { w: "majority" }
        });
        return result;
    } catch (error) {
        if (error instanceof HttpError) {
            throw error;
        }

        if (isTransactionUnsupportedError(error)) {
            throw new HttpError(
                503,
                "This operation requires a transaction-capable MongoDB deployment",
                "TRANSACTIONS_REQUIRED"
            );
        }

        if (isRetryableTransactionError(error)) {
            throw new HttpError(
                503,
                "The operation could not be completed due to concurrent changes; retry the request",
                "TRANSACTION_RETRY"
            );
        }

        throw error;
    } finally {
        await session.endSession();
    }
};

module.exports = {
    runInTransaction,
    isTransactionUnsupportedError,
    isRetryableTransactionError
};
