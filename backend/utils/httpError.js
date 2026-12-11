class HttpError extends Error {
    constructor(statusCode, message, code) {
        super(message);
        this.name = "HttpError";
        this.statusCode = statusCode;
        this.errorCode = code;
    }
}

module.exports = HttpError;
