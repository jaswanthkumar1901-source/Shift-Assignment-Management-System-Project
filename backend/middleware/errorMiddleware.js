const HttpError = require("../utils/httpError");

const errorMiddleware = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    let statusCode = Number.isInteger(error.statusCode)
        ? error.statusCode
        : error.status;
    let code = error.errorCode;
    let message = error instanceof HttpError
        ? error.message
        : "Request could not be completed";

    if (error.code === 11000) {
        statusCode = 409;
        code = "DUPLICATE_RESOURCE";
        message = "A resource with the same unique value already exists";
    } else if (error.name === "ValidationError" || error.name === "CastError") {
        statusCode = 400;
        code = "VALIDATION_ERROR";
        message = "Request data is invalid";
    } else if (error.type === "entity.parse.failed") {
        statusCode = 400;
        code = "INVALID_JSON";
        message = "Request body must contain valid JSON";
    } else if (error.type === "entity.too.large") {
        statusCode = 413;
        code = "REQUEST_TOO_LARGE";
        message = "Request body is too large";
    }

    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
        statusCode = 500;
    }

    if (statusCode >= 500) {
        console.error(
            "Request failed:",
            error.name || "Error",
            error.errorCode || "UNEXPECTED_ERROR"
        );
        message = error instanceof HttpError && statusCode === 503
            ? error.message
            : "Internal server error";
    } else if (statusCode === 404 && !(error instanceof HttpError)) {
        message = "Route not found";
    }

    return res.status(statusCode).json({
        success: false,
        message,
        ...(code ? { code } : {})
    });
};

module.exports = errorMiddleware;