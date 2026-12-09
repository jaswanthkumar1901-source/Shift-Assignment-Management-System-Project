
const mongoose = require("mongoose");
const shiftService = require("../services/shiftService");

// CREATE SHIFT
const createShift = async (req, res) => {
    try {
        const { shiftName, startTime, endTime } = req.body || {};

        // Validate required fields and types
        if (
            typeof shiftName !== "string" ||
            typeof startTime !== "string" ||
            typeof endTime !== "string" ||
            !shiftName.trim() ||
            !startTime.trim() ||
            !endTime.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Shift name, start time and end time are required"
            });
        }

        // Require ISO 8601 dates with explicit timezone
        const isoWithTimezone =
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

        if (
            !isoWithTimezone.test(startTime) ||
            !isoWithTimezone.test(endTime)
        ) {
            return res.status(400).json({
                success: false,
                message: "Times must use ISO 8601 with a timezone"
            });
        }

        const start = new Date(startTime);
        const end = new Date(endTime);

        // Validate date conversion
        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime())
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid shift date or time"
            });
        }

        // End time must be later than start time
        if (end <= start) {
            return res.status(400).json({
                success: false,
                message: "End time must be greater than start time"
            });
        }

        const shift = await shiftService.createShift({
            shiftName: shiftName.trim(),
            startTime: start,
            endTime: end,

            // Use authenticated manager ID
            createdBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Shift created successfully",
            shift
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid shift data"
            });
        }

        console.error("Shift creation failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Error creating shift"
        });
    }
};

// GET ALL SHIFTS
const getAllShifts = async (req, res) => {
    try {
        const shifts = await shiftService.getAllShifts();

        return res.status(200).json({
            success: true,
            count: shifts.length,
            shifts
        });

    } catch (error) {
        console.error("Fetch shifts failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Error fetching shifts"
        });
    }
};

// GET SHIFT BY ID
const getShiftById = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate MongoDB ObjectId
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid shift ID"
            });
        }

        const shift = await shiftService.getShiftById(id);

        if (!shift) {
            return res.status(404).json({
                success: false,
                message: "Shift not found"
            });
        }

        return res.status(200).json({
            success: true,
            shift
        });

    } catch (error) {
        console.error("Get shift failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Error fetching shift"
        });
    }
};

module.exports = {
    createShift,
    getAllShifts,
    getShiftById
};
