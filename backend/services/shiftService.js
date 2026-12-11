const Shift = require("../models/shift");
const Assignment = require("../models/assignment");
const HttpError = require("../utils/httpError");
const {
    isValidShiftName,
    parseIsoDateTime
} = require("../utils/shiftValidation");
const {
    runInTransaction
} = require("./transactionService");
const {
    lockShift,
    lockStaffUsers,
    findAssignedStaffIds,
    hasStaffOverlap
} = require("./concurrencyService");

const createShift = async ({ shiftName, startTime, endTime, createdBy }) => {
    const name = isValidShiftName(shiftName);
    if (!name) {
        throw new HttpError(
            400,
            "Shift name must contain 2 to 100 characters",
            "INVALID_SHIFT_NAME"
        );
    }

    const start = startTime instanceof Date
        ? startTime
        : parseIsoDateTime(startTime);
    const end = endTime instanceof Date
        ? endTime
        : parseIsoDateTime(endTime);

    if (!start || !end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        throw new HttpError(400, "Invalid shift date or time", "INVALID_SHIFT_TIME");
    }

    if (end <= start) {
        throw new HttpError(
            400,
            "End time must be greater than start time",
            "INVALID_SHIFT_TIME_RANGE"
        );
    }

    return Shift.create({
        shiftName: name,
        startTime: start,
        endTime: end,
        createdBy
    });
};

const getAllShifts = async () => Shift.find({})
    .sort({ startTime: 1 })
    .lean();

const getShiftById = async (shiftId) => Shift.findById(shiftId).lean();

const updateShiftById = async (shiftId, updateData) => {
    const allowedFields = new Set(["shiftName", "startTime", "endTime"]);
    const fields = Object.keys(updateData || {});

    if (fields.length === 0 || fields.some(field => !allowedFields.has(field))) {
        throw new HttpError(
            400,
            "Only shiftName, startTime, and endTime may be updated",
            "INVALID_SHIFT_UPDATE_FIELDS"
        );
    }

    let updatedName;
    if (Object.prototype.hasOwnProperty.call(updateData, "shiftName")) {
        updatedName = isValidShiftName(updateData.shiftName);
        if (!updatedName) {
            throw new HttpError(
                400,
                "Shift name must contain 2 to 100 characters",
                "INVALID_SHIFT_NAME"
            );
        }
    }

    const startInput = Object.prototype.hasOwnProperty.call(updateData, "startTime")
        ? updateData.startTime
        : undefined;
    const endInput = Object.prototype.hasOwnProperty.call(updateData, "endTime")
        ? updateData.endTime
        : undefined;
    const parsedStart = startInput === undefined
        ? undefined
        : (startInput instanceof Date ? startInput : parseIsoDateTime(startInput));
    const parsedEnd = endInput === undefined
        ? undefined
        : (endInput instanceof Date ? endInput : parseIsoDateTime(endInput));

    if ((startInput !== undefined && !parsedStart) ||
        (endInput !== undefined && !parsedEnd)) {
        throw new HttpError(400, "Invalid shift date or time", "INVALID_SHIFT_TIME");
    }

    if (!await Shift.exists({ _id: shiftId })) {
        throw new HttpError(404, "Shift not found", "SHIFT_NOT_FOUND");
    }

    return runInTransaction(async (session) => {
        const shift = await lockShift(shiftId, session);
        const assignedStaffIds = await findAssignedStaffIds(shiftId, session);
        await lockStaffUsers(assignedStaffIds, session);

        const start = parsedStart || shift.startTime;
        const end = parsedEnd || shift.endTime;
        if (end <= start) {
            throw new HttpError(
                400,
                "End time must be greater than start time",
                "INVALID_SHIFT_TIME_RANGE"
            );
        }

        const timingChanged =
            start.getTime() !== shift.startTime.getTime() ||
            end.getTime() !== shift.endTime.getTime();

        if (timingChanged) {
            for (const staffId of assignedStaffIds) {
                if (await hasStaffOverlap(
                    staffId,
                    start,
                    end,
                    shiftId,
                    session
                )) {
                    throw new HttpError(
                        409,
                        "Shift update would cause overlapping staff assignments",
                        "SHIFT_ASSIGNMENT_OVERLAP"
                    );
                }
            }
        }

        if (updatedName !== undefined) {
            shift.shiftName = updatedName;
        }
        if (parsedStart) {
            shift.startTime = parsedStart;
        }
        if (parsedEnd) {
            shift.endTime = parsedEnd;
        }

        await shift.save({ session });
        return shift;
    });
};

const deleteShiftById = async (shiftId) => {
    if (!await Shift.exists({ _id: shiftId })) {
        throw new HttpError(404, "Shift not found", "SHIFT_NOT_FOUND");
    }

    if (await Assignment.exists({ shiftId })) {
        throw new HttpError(
            409,
            "A shift with assignments cannot be deleted",
            "SHIFT_HAS_ASSIGNMENTS"
        );
    }

    return runInTransaction(async (session) => {
        const shift = await lockShift(shiftId, session);
        const hasAssignments = await Assignment.exists({ shiftId }).session(session);

        if (hasAssignments) {
            throw new HttpError(
                409,
                "A shift with assignments cannot be deleted",
                "SHIFT_HAS_ASSIGNMENTS"
            );
        }

        await Shift.deleteOne({ _id: shiftId }, { session });
        return shift;
    });
};

module.exports = {
    createShift,
    getAllShifts,
    getShiftById,
    updateShiftById,
    deleteShiftById
};
