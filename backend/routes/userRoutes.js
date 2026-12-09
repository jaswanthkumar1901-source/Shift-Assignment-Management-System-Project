const express = require("express");

const registerUser = require("../controllers/registerUserController");
const loginUser = require("../controllers/loginUserController");
const getCurrentUser = require("../controllers/getCurrentUserController");

const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/me", authMiddleware, getCurrentUser);

module.exports = router;