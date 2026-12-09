
const Shift = require("../models/shift");
const Assignment = require("../models/assignment");

const createShift = async ({
    shiftName,
    startTime,
    endTime,
    createdBy
}) => {
    const shift = await Shift.create({
        shiftName,
        startTime,
        endTime,
        createdBy
    });

    return shift;
};



const getAllShifts = async () => {
    const shifts = await Shift.find({})
        .sort({ startTime: 1 })
        .lean();

    return shifts;
};



const getShiftById = async (shiftId) => {
    const shift = await Shift.findById(shiftId).lean();

    return shift;
};



const hasAssignmentOverlap = async (
    shiftId,
    newStartTime,
    newEndTime
) => {
    
    const currentAssignments = await Assignment.find({
        shiftId
    })
        .select("staffId")
        .lean();

    if (currentAssignments.length === 0) {
        return false;
    }

    const staffIds = currentAssignments.map(
        assignment => assignment.staffId
    );

   
    const otherAssignments = await Assignment.find({
        staffId: { $in: staffIds },
        shiftId: { $ne: shiftId }
    })
        .select("shiftId")
        .lean();

    if (otherAssignments.length === 0) {
        return false;
    }

    const otherShiftIds = otherAssignments.map(
        assignment => assignment.shiftId
    );

    
    const overlappingShift = await Shift.exists({
        _id: { $in: otherShiftIds },
        startTime: { $lt: newEndTime },
        endTime: { $gt: newStartTime }
    });

    return Boolean(overlappingShift);
};



const updateShiftById = async (
    shiftId,
    updateData
) => {
   
    const existingShift = await Shift.findById(
        shiftId
    ).lean();

    if (!existingShift) {
        return null;
    }


    const allowedFields = [
        "shiftName",
        "startTime",
        "endTime"
    ];

    const fields = Object.keys(updateData);

    if (
        fields.length === 0 ||
        fields.some(
            field => !allowedFields.includes(field)
        )
    ) {
        const error = new Error(
            "Invalid shift update fields"
        );
        error.statusCode = 400;
        throw error;
    }

    
    const finalStartTime = new Date(
        updateData.startTime ??
        existingShift.startTime
    );

    const finalEndTime = new Date(
        updateData.endTime ??
        existingShift.endTime
    );


    if (
        Number.isNaN(finalStartTime.getTime()) ||
        Number.isNaN(finalEndTime.getTime())
    ) {
        const error = new Error(
            "Invalid shift date or time"
        );
        error.statusCode = 400;
        throw error;
    }

   
    if (finalEndTime <= finalStartTime) {
        const error = new Error(
            "End time must be greater than start time"
        );
        error.statusCode = 400;
        throw error;
    }

    
    if (
        Object.prototype.hasOwnProperty.call(
            updateData,
            "shiftName"
        ) &&
        (
            typeof updateData.shiftName !== "string" ||
            !updateData.shiftName.trim()
        )
    ) {
        const error = new Error(
            "Shift name must be a non-empty string"
        );
        error.statusCode = 400;
        throw error;
    }

    
    const timingChanged =
        finalStartTime.getTime() !==
            new Date(existingShift.startTime).getTime() ||
        finalEndTime.getTime() !==
            new Date(existingShift.endTime).getTime();

    if (timingChanged) {
        const overlap = await hasAssignmentOverlap(
            shiftId,
            finalStartTime,
            finalEndTime
        );

        if (overlap) {
            const error = new Error(
                "Shift update would cause overlapping staff assignments"
            );
            error.statusCode = 409;
            throw error;
        }
    }

    const safeUpdate = {};

    if (
        Object.prototype.hasOwnProperty.call(
            updateData,
            "shiftName"
        )
    ) {
        safeUpdate.shiftName =
            updateData.shiftName.trim();
    }

    if (
        Object.prototype.hasOwnProperty.call(
            updateData,
            "startTime"
        )
    ) {
        safeUpdate.startTime = finalStartTime;
    }

    if (
        Object.prototype.hasOwnProperty.call(
            updateData,
            "endTime"
        )
    ) {
        safeUpdate.endTime = finalEndTime;
    }

   
    const updatedShift =
        await Shift.findByIdAndUpdate(
            shiftId,
            { $set: safeUpdate },
            {
                new: true,
                runValidators: true
            }
        ).lean();

    return updatedShift;
};


module.exports = {
    createShift,
    getAllShifts,
    getShiftById,
    updateShiftById,
    hasAssignmentOverlap
};
