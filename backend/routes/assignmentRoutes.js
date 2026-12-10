const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const assignmentController = require("../controllers/assignmentController");

const router = express.Router();

router.post(
    "/",
    authMiddleware,
    authorizeRoles("MANAGER"),
    assignmentController.createAssignment
);

router.get(
    "/",
    authMiddleware,
    authorizeRoles("MANAGER"),
    assignmentController.getAllAssignments
);

router.get(
    "/my",
    authMiddleware,
    authorizeRoles("STAFF"),
    assignmentController.getMyAssignments
);

router.get(
    "/:id",
    authMiddleware,
    authorizeRoles("MANAGER"),
    assignmentController.getAssignmentById
);

router.delete(
    "/:id",
    authMiddleware,
    authorizeRoles("MANAGER"),
    assignmentController.deleteAssignment
);

module.exports = router;
