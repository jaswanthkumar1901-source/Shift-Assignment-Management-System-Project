const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user");
const HttpError = require("../utils/httpError");
const { publicRateLimit, userRateLimit } = require("./loginRateLimit");

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            throw new HttpError(
                401,
                "Authorization token is required",
                "TOKEN_REQUIRED"
            );
        }

        const parts = authHeader.trim().split(/\s+/);
        if (parts.length !== 2 ||
            parts[0].toLowerCase() !== "bearer" ||
            !parts[1]) {
            throw new HttpError(
                401,
                "Invalid authorization format",
                "INVALID_AUTHORIZATION"
            );
        }

        if (!process.env.JWT_SECRET) {
            throw new HttpError(
                503,
                "Authentication is not configured",
                "AUTH_NOT_CONFIGURED"
            );
        }

        const decoded = jwt.verify(
            parts[1],
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        if (!decoded || typeof decoded !== "object" ||
            typeof decoded.userId !== "string" ||
            !mongoose.isObjectIdOrHexString(decoded.userId) ||
            !Number.isFinite(decoded.exp)) {
            throw new HttpError(401, "Invalid token payload", "INVALID_TOKEN");
        }

        req.verifiedUserId = decoded.userId.toLowerCase();
        return await userRateLimit(req, res, async () => {
            const user = await User.findById(req.verifiedUserId)
                .select("_id name email role phone +tokenVersion");
            if (!user) {
                throw new HttpError(401, "User account not found", "USER_NOT_FOUND");
            }

            if ((decoded.version ?? 0) !== (user.tokenVersion ?? 0)) {
                throw new HttpError(401, "Session is no longer valid. Sign in again.", "SESSION_REVOKED");
            }

            if (!["STAFF", "MANAGER"].includes(user.role)) {
                throw new HttpError(401, "Invalid user role", "INVALID_USER_ROLE");
            }

            req.user = {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                phone: user.phone || ""
            };
            return next();
        });
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return publicRateLimit(req, res, () => next(new HttpError(401, "Token has expired", "TOKEN_EXPIRED")));
        }

        if (error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError") {
            return publicRateLimit(req, res, () => next(new HttpError(401, "Invalid token", "INVALID_TOKEN")));
        }

        if (!(error instanceof HttpError)) {
            console.error("Authentication failed:", error.name || "Error");
        }
        if (error.statusCode === 401) {
            return publicRateLimit(req, res, () => next(error));
        }
        return next(error);
    }
};

module.exports = authMiddleware;
