const userService = require("../services/userServices");
const generateToken = require("../utils/generateToken");
const HttpError = require("../utils/httpError");

const loginUser = async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        throw new HttpError(
            400,
            "Email and password are required",
            "MISSING_CREDENTIALS"
        );
    }

    const userData = await userService.loginUser(email, password);
    const token = generateToken(userData);

    return res.status(200).json({
        success: true,
        message: "Login successful",
        token,
        user: userData
    });
};

module.exports = loginUser;
