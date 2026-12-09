const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user");

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Authorization token is required"
            });
        }

        const parts = authHeader.trim().split(/\s+/);

        if (
            parts.length !== 2 ||
            parts[0].toLowerCase() !== "bearer" ||
            !parts[1]
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format"
            });
        }

        const token = parts[1];

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );


        if (
            typeof decoded.userId !== "string" ||
            !mongoose.isObjectIdOrHexString(decoded.userId) ||
            !Number.isFinite(decoded.exp)
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid token payload"
            });
        }
        const user = await User.findById(decoded.userId)
            .select("_id name email role");

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User account not found"
            });
        }


        if (!["STAFF", "MANAGER"].includes(user.role)) {
            return res.status(401).json({
                success: false,
                message: "Invalid user role"
            });
        }


        req.user = {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        };
        next();

    } catch (error) {

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Token has expired"
            });
        }

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid token"
            });
        }

        console.error(
            "Authentication failed:",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Authentication failed"
        });
    }
};

module.exports = authMiddleware;