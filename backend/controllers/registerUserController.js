const userService = require("../services/userServices");
const HttpError = require("../utils/httpError");

const registerUser = async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
        throw new HttpError(
            400,
            "Name, email and password are required",
            "MISSING_REGISTRATION_FIELDS"
        );
    }

    const userData = await userService.registerUser(name, email, password);
    return res.status(201).json({
        success: true,
        message: "staff registered successfully",
        user: userData
    });
};

module.exports = registerUser;
