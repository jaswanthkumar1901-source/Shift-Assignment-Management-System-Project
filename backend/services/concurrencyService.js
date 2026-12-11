const HttpError = require("../utils/httpError");
const User = require("../models/user");
const Shift = require("../models/shift");
const Assignment = require("../models/assignment");

const lockShift = async (shiftId, session) => {
    const shift = await Shift.findOneAndUpdate(
        { _id: shiftId },
        { $inc: { assignmentVersion: 1 } },
        { returnDocument: "after", session }
    );

    if (!shift) {
        throw new HttpError(404, "Shift not found", "SHIFT_NOT_FOUND");
    }

    return shift;
};

const lockStaffUsers = async (staffIds, session) => {
    const sortedIds = [...new Set(staffIds.map(id => id.toString()))].sort();
    const users = [];

    for (const id of sortedIds) {
        const user = await User.findOneAndUpdate(
            { _id: id },
            { $inc: { assignmentVersion: 1 } },
            { returnDocument: "after", session }
        );

        if (!user) {
            throw new HttpError(
                409,
                "An assignment references a missing user",
                "INVALID_ASSIGNMENT_REFERENCE"
            );
        }

        users.push(user);
    }

    return users;
};

const findAssignedStaffIds = async (shiftId, session) => {
    const assignments = await Assignment.find({ shiftId })
        .select("staffId")
        .session(session)
        .lean();

    return assignments.map(assignment => assignment.staffId);
};

const hasStaffOverlap = async (
    staffId,
    proposedStart,
    proposedEnd,
    excludedShiftId,
    session
) => {
    const assignments = await Assignment.find({
        staffId,
        shiftId: { $ne: excludedShiftId }
    })
        .select("shiftId")
        .session(session)
        .lean();

    if (assignments.length === 0) {
        return false;
    }

    return Boolean(await Shift.exists({
        _id: { $in: assignments.map(assignment => assignment.shiftId) },
        startTime: { $lt: proposedEnd },
        endTime: { $gt: proposedStart }
    }).session(session));
};

module.exports = {
    lockShift,
    lockStaffUsers,
    findAssignedStaffIds,
    hasStaffOverlap
};
