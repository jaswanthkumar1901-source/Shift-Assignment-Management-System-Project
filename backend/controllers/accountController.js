const bcrypt = require("bcryptjs");
const User = require("../models/user");
const HttpError = require("../utils/httpError");

function fields(body, allowed, code) {
    if (!body || Array.isArray(body) || typeof body !== "object" ||
        Object.keys(body).length === 0 ||
        Object.keys(body).some(key => !allowed.includes(key))) {
        throw new HttpError(400, "The request contains invalid fields.", code);
    }
    return body;
}

async function updateProfile(req, res) {
    const { name, phone } = fields(req.body, ["name", "phone"], "INVALID_PROFILE_FIELDS");
    const update = { $set: {} };
    if (name !== undefined) {
        if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
            throw new HttpError(400, "Use 2 to 100 characters for your name.", "INVALID_NAME");
        }
        update.$set.name = name.trim();
    }
    if (phone !== undefined) {
        if (typeof phone !== "string" || (phone.trim() && !/^\+[1-9]\d{7,14}$/.test(phone.trim()))) {
            throw new HttpError(400, "Enter a phone number with its country code, or leave it blank.", "INVALID_PHONE");
        }
        if (phone.trim()) update.$set.phone = phone.trim();
        else update.$unset = { phone: 1 };
    }
    if (!Object.keys(update.$set).length) delete update.$set;
    const user = await User.findByIdAndUpdate(req.user._id, update, {
        returnDocument: "after", runValidators: true, projection: "_id name email role phone"
    }).lean();
    if (!user) throw new HttpError(401, "Sign in again.", "SESSION_REVOKED");
    return res.json({ success: true, user: { ...user, phone: user.phone || "" } });
}

async function changePassword(req, res) {
    const { currentPassword, newPassword, confirmPassword } = fields(
        req.body, ["currentPassword", "newPassword", "confirmPassword"], "INVALID_PASSWORD_FIELDS"
    );
    if (typeof newPassword !== "string" || newPassword.length < 12 || newPassword.length > 32 ||
        Buffer.byteLength(newPassword, "utf8") > 72 || !newPassword.trim() ||
        newPassword === currentPassword || newPassword !== confirmPassword) {
        throw new HttpError(400, "Use a different password with 12 to 32 characters, at most 72 UTF-8 bytes, and matching confirmation.", "INVALID_NEW_PASSWORD");
    }
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (typeof currentPassword !== "string" || Buffer.byteLength(currentPassword, "utf8") > 72 ||
        !user || !await bcrypt.compare(currentPassword, user.passwordHash)) {
        throw new HttpError(400, "Unable to verify the current password.", "CURRENT_PASSWORD_INVALID");
    }
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const result = await User.updateOne(
        { _id: user._id, passwordHash: user.passwordHash },
        { $set: { passwordHash }, $inc: { tokenVersion: 1 } }
    );
    if (!result.modifiedCount) throw new HttpError(409, "The password changed during this request. Sign in again.", "PASSWORD_CHANGED");
    return res.json({ success: true });
}

module.exports = { updateProfile, changePassword };
