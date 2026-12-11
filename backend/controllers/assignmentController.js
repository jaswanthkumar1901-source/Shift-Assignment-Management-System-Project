const mongoose = require("mongoose");
const assignmentService = require("../services/assignmentService");
const HttpError = require("../utils/httpError");

const requireObjectBody = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new HttpError(400, "A JSON object is required", "INVALID_REQUEST_BODY");
    }
};

const validateCreateBody = (body) => {
    requireObjectBody(body);
    const allowed = new Set(["staffId", "shiftId"]);
    const fields = Object.keys(body);

    if (fields.length !== allowed.size || fields.some(field => !allowed.has(field))) {
        throw new HttpError(
            400,
            "Only staffId and shiftId are accepted",
            "INVALID_ASSIGNMENT_FIELDS"
        );
    }

    for (const [field, value] of Object.entries(body)) {
        if (!mongoose.isObjectIdOrHexString(value)) {
            throw new HttpError(400, `Invalid ${field}`, "INVALID_OBJECT_ID");
        }
    }
};

const requireAssignmentId = (id) => {
    assignmentService.validateObjectId(id, "assignment");
};

const createAssignment = async (req, res) => {
    validateCreateBody(req.body);

    const assignment = await assignmentService.createAssignment({
        staffId: req.body.staffId,
        shiftId: req.body.shiftId,
        assignedBy: req.user._id
    });

    return res.status(201).json({
        success: true,
        message: "Staff assigned to shift successfully",
        assignment
    });
};

const getAllAssignments = async (req, res) => {
    const assignments = await assignmentService.getAllAssignments();
    return res.status(200).json({
        success: true,
        count: assignments.length,
        assignments
    });
};

const getAssignmentById = async (req, res) => {
    requireAssignmentId(req.params.id);
    const assignment = await assignmentService.getAssignmentById(req.params.id);
    if (!assignment) {
        throw new HttpError(404, "Assignment not found", "ASSIGNMENT_NOT_FOUND");
    }
    return res.status(200).json({ success: true, assignment });
};

const getMyAssignments = async (req, res) => {
    const assignments = await assignmentService.getAssignmentsForStaff(req.user._id);
    return res.status(200).json({
        success: true,
        count: assignments.length,
        assignments
    });
};

const deleteAssignment = async (req, res) => {
    requireAssignmentId(req.params.id);
    const assignment = await assignmentService.removeAssignmentById(req.params.id);
    return res.status(200).json({
        success: true,
        message: "Assignment removed successfully",
        assignment
    });
};

module.exports = {
    createAssignment,
    getAllAssignments,
    getAssignmentById,
    getMyAssignments,
    deleteAssignment
};
