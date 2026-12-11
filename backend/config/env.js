const jwt = require("jsonwebtoken");

const configurationError = (message) => {
    const error = new Error(message);
    error.safeToLog = true;
    return error;
};

const validateEnvironment = (env = process.env) => {
    const missing = ["MONGO_URI", "JWT_SECRET"].filter(
        name => typeof env[name] !== "string" || !env[name].trim()
    );

    if (missing.length > 0) {
        throw configurationError(
            `Missing required environment variables: ${missing.join(", ")}`
        );
    }

    if (Buffer.byteLength(env.JWT_SECRET, "utf8") < 32) {
        throw configurationError("JWT_SECRET must contain at least 32 bytes");
    }

    if (env.PORT !== undefined &&
        (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) {
        throw configurationError("PORT must be an integer between 1 and 65535");
    }

    try {
        jwt.sign(
            { environmentCheck: true },
            env.JWT_SECRET,
            {
                expiresIn: env.JWT_EXPIRES_IN || "8h",
                algorithm: "HS256"
            }
        );
    } catch {
        throw configurationError("JWT_EXPIRES_IN is invalid");
    }
};

module.exports = validateEnvironment;
