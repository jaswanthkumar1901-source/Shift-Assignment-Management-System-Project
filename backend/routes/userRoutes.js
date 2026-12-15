const express = require("express");

const registerUser = require("../controllers/registerUserController");
const loginUser = require("../controllers/loginUserController");
const getCurrentUser = require("../controllers/getCurrentUserController");
const getStaff = require("../controllers/getStaffController");
const { updateProfile, changePassword } = require("../controllers/accountController");
const { passwordChangeLimit } = require("../middleware/loginRateLimit");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");
const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/me", authMiddleware, getCurrentUser);
router.patch("/me", authMiddleware, updateProfile);
router.patch("/password", authMiddleware, passwordChangeLimit, changePassword);
router.get("/staff", authMiddleware, authorizeRoles("MANAGER"), getStaff);

module.exports = router;