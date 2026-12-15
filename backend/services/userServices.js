const User = require("../models/user");
const bcrypt = require("bcryptjs");
const { randomBytes } = require("node:crypto");
const HttpError = require("../utils/httpError");

const unknownUserHash = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);

const registerUser = async (name, email, password) => {
    if (typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string") {
        throw new HttpError(400, "Invalid input data", "INVALID_INPUT");
    }

    name = name.trim();
    email = email.trim().toLowerCase();

    if (name.length < 2 || name.length > 100) {
        throw new HttpError(
            400,
            "Name must contain 2 to 100 characters",
            "INVALID_NAME"
        );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email) || email.length > 254) {
        throw new HttpError(400, "Invalid email address", "INVALID_EMAIL");
    }

    if (password.length < 8 || password.length > 32 ||
        Buffer.byteLength(password, "utf8") > 72) {
        throw new HttpError(
            400,
            "Password must be between 8 and 32 characters",
            "INVALID_PASSWORD"
        );
    }

    if (await User.exists({ email })) {
        throw new HttpError(409, "Email already registered", "EMAIL_REGISTERED");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
        name,
        email,
        passwordHash,
        role: "STAFF"
    });

    return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
    };
};

const loginUser = async (email, password) => {
    if (typeof email !== "string" || typeof password !== "string") {
        throw new HttpError(400, "Invalid input data", "INVALID_INPUT");
    }

    email = email.trim().toLowerCase();
    if (!email || !password) {
        throw new HttpError(
            400,
            "Email and password are required",
            "MISSING_CREDENTIALS"
        );
    }

    if (password.length < 8 || password.length > 32 ||
        Buffer.byteLength(password, "utf8") > 72) {
        throw new HttpError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    const user = await User.findOne({ email }).select("+passwordHash +tokenVersion");
    const matches = await bcrypt.compare(password, user?.passwordHash || unknownUserHash);
    if (!user || !matches) {
        throw new HttpError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    return {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        tokenVersion: user.tokenVersion ?? 0
    };
};

const listStaff = ({ namePrefix, limit, after }) => {
    const filter = { role: "STAFF" };
    if (namePrefix) {
        const literal = namePrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        filter.name = { $regex: new RegExp("^" + literal, "i") };
    }
    if (after) filter._id = { $gt: after };

    return User.find(filter)
        .select({ _id: 1, name: 1 })
        .sort({ _id: 1 })
        .limit(limit)
        .lean();
};

module.exports = { registerUser, loginUser, listStaff };
