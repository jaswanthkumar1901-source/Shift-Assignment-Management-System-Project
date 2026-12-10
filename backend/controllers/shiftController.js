const mongoose = require("mongoose");
const shiftService = require("../services/shiftService");
const HttpError = require("../utils/httpError");
const {
    isValidShiftName,
    parseIsoDateTime
} = require("../utils/shiftValidation");

const requireObjectBody = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new HttpError(400, "A JSON object is required", "INVALID_REQUEST_BODY");
    }
};

const validateShiftFields = (body, partial) => {
    requireObjectBody(body);
    const allowed = new Set(["shiftName", "startTime", "endTime"]);
    const fields = Object.keys(body);

    if (fields.some(field => !allowed.has(field))) {
        throw new HttpError(
            400,
            "Only shiftName, startTime, and endTime are accepted",
            "INVALID_SHIFT_FIELDS"
        );
    }

    if (!partial && fields.length !== allowed.size) {
        throw new HttpError(
            400,
            "Shift name, start time, and end time are required",
            "MISSING_SHIFT_FIELDS"
        );
    }

    if (partial && fields.length === 0) {
        throw new HttpError(400, "At least one field is required", "EMPTY_PATCH");
    }

    const result = {};
    if (Object.prototype.hasOwnProperty.call(body, "shiftName")) {
        const name = isValidShiftName(body.shiftName);
        if (!name) {
            throw new HttpError(
                400,
                "Shift name must contain 2 to 100 characters",
                "INVALID_SHIFT_NAME"
            );
        }
        result.shiftName = name;
    }

    for (const field of ["startTime", "endTime"]) {
        if (Object.prototype.hasOwnProperty.call(body, field)) {
            const date = parseIsoDateTime(body[field]);
            if (!date) {
                throw new HttpError(
                    400,
                    `${field} must be a valid ISO 8601 date-time with a timezone`,
                    "INVALID_SHIFT_TIME"
                );
            }
            result[field] = date;
        }
    }

    return result;
};

const requireObjectId = (id) => {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new HttpError(400, "Invalid shift ID", "INVALID_OBJECT_ID");
    }
};

const createShift = async (req, res) => {
    const data = validateShiftFields(req.body, false);
    if (data.endTime <= data.startTime) {
        throw new HttpError(
            400,
            "End time must be greater than start time",
            "INVALID_SHIFT_TIME_RANGE"
        );
    }

    const shift = await shiftService.createShift({
        ...data,
        createdBy: req.user._id
    });

    return res.status(201).json({
        success: true,
        message: "Shift created successfully",
        shift
    });
};

const getAllShifts = async (req, res) => {
    const shifts = await shiftService.getAllShifts();
    return res.status(200).json({
        success: true,
        count: shifts.length,
        shifts
    });
};

const getShiftById = async (req, res) => {
    requireObjectId(req.params.id);
    const shift = await shiftService.getShiftById(req.params.id);

    if (!shift) {
        throw new HttpError(404, "Shift not found", "SHIFT_NOT_FOUND");
    }

    return res.status(200).json({ success: true, shift });
};

const updateShift = async (req, res) => {
    requireObjectId(req.params.id);
    const updateData = validateShiftFields(req.body, true);
    const shift = await shiftService.updateShiftById(req.params.id, updateData);
    return res.status(200).json({
        success: true,
        message: "Shift updated successfully",
        shift
    });
};

const deleteShift = async (req, res) => {
    requireObjectId(req.params.id);
    const shift = await shiftService.deleteShiftById(req.params.id);
    return res.status(200).json({
        success: true,
        message: "Shift deleted successfully",
        shift
    });
};

module.exports = {
    createShift,
    getAllShifts,
    getShiftById,
    updateShift,
    deleteShift
};
