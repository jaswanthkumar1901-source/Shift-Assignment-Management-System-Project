
const express = require("express");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const shiftController = require("../controllers/shiftController");

const router = express.Router();

// POST /api/shifts
// Only MANAGER can create shifts
router.post(
    "/",
    authMiddleware,
    authorizeRoles("MANAGER"),
    shiftController.createShift
);

// GET /api/shifts
// Only MANAGER can retrieve all shifts
router.get(
    "/",
    authMiddleware,
    authorizeRoles("MANAGER"),
    shiftController.getAllShifts
);

// GET /api/shifts/:id
// Only MANAGER can retrieve a shift by ID
router.get(
    "/:id",
    authMiddleware,
    authorizeRoles("MANAGER"),
    shiftController.getShiftById
);

router.patch(
    "/:id",
    authMiddleware,
    authorizeRoles("MANAGER"),
    shiftController.updateShift
);

router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles("MANAGER"),
    shiftController.deleteShift
);

module.exports = router;
