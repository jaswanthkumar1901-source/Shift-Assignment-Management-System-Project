const mongoose = require("mongoose");
const Assignment = require("../models/assignment");
const Shift = require("../models/shift");
const User = require("../models/user");
const HttpError = require("../utils/httpError");
const { runInTransaction } = require("./transactionService");
const {
    lockShift,
    lockStaffUsers,
    hasStaffOverlap
} = require("./concurrencyService");

const createAssignment = async ({ staffId, shiftId, assignedBy }) => {
    const [existingShift, existingStaff] = await Promise.all([
        Shift.findById(shiftId).select("_id"),
        User.findById(staffId).select("_id role")
    ]);

    if (!existingShift) {
        throw new HttpError(404, "Shift not found", "SHIFT_NOT_FOUND");
    }
    if (!existingStaff) {
        throw new HttpError(404, "Staff user not found", "STAFF_NOT_FOUND");
    }
    if (existingStaff.role !== "STAFF") {
        throw new HttpError(
            400,
            "Assignments can only be made to STAFF users",
            "INVALID_ASSIGNMENT_ROLE"
        );
    }

    return runInTransaction(async (session) => {
        const shift = await lockShift(shiftId, session);
        const [staff] = await lockStaffUsers([staffId], session);

        if (staff.role !== "STAFF") {
            throw new HttpError(
                400,
                "Assignments can only be made to STAFF users",
                "INVALID_ASSIGNMENT_ROLE"
            );
        }

        if (await Assignment.exists({ staffId, shiftId }).session(session)) {
            throw new HttpError(
                409,
                "This staff member is already assigned to the shift",
                "DUPLICATE_ASSIGNMENT"
            );
        }

        if (await hasStaffOverlap(
            staffId,
            shift.startTime,
            shift.endTime,
            shiftId,
            session
        )) {
            throw new HttpError(
                409,
                "The staff member already has an overlapping shift",
                "ASSIGNMENT_OVERLAP"
            );
        }

        const assignment = new Assignment({
            staffId,
            shiftId,
            assignedBy
        });
        await assignment.save({ session });
        return assignment;
    });
};

const populateAssignment = (query) => query
    .populate({ path: "staffId", select: "name email role" })
    .populate({ path: "shiftId", select: "shiftName startTime endTime" })
    .lean();

const getAllAssignments = async () => populateAssignment(
    Assignment.find({}).sort({ createdAt: -1 })
);

const getAssignmentById = async (assignmentId) => populateAssignment(
    Assignment.findById(assignmentId)
);

const getAssignmentsForStaff = async (staffId) => populateAssignment(
    Assignment.find({ staffId }).sort({ createdAt: -1 })
);

const removeAssignmentById = async (assignmentId) => {
    if (!await Assignment.exists({ _id: assignmentId })) {
        throw new HttpError(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND");
    }

    return runInTransaction(async (session) => {
        const existing = await Assignment.findById(assignmentId).session(session);
        if (!existing) {
            throw new HttpError(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND");
        }

        await lockShift(existing.shiftId, session);
        await lockStaffUsers([existing.staffId], session);

        const current = await Assignment.findById(assignmentId).session(session);
        if (!current) {
            throw new HttpError(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND");
        }

        await Assignment.deleteOne({ _id: assignmentId }, { session });
        return current;
    });
};

const validateObjectId = (id, label) => {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new HttpError(400, `Invalid ${label} ID`, "INVALID_OBJECT_ID");
    }
};

module.exports = {
    createAssignment,
    getAllAssignments,
    getAssignmentById,
    getAssignmentsForStaff,
    removeAssignmentById,
    validateObjectId
};
