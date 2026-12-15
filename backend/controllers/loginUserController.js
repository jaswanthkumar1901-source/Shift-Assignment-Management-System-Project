const userService = require("../services/userServices");
const generateToken = require("../utils/generateToken");
const HttpError = require("../utils/httpError");
const { beginLoginAttempt } = require("../middleware/loginRateLimit");

const loginUser = async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        throw new HttpError(
            400,
            "Email and password are required",
            "MISSING_CREDENTIALS"
        );
    }

    const complete = beginLoginAttempt(req, res, email);
    if (!complete) return;

    let userData;
    let outcome = "other";
    try {
        userData = await userService.loginUser(email, password);
        outcome = "success";
    } catch (error) {
        if (error.errorCode === "INVALID_CREDENTIALS") outcome = "invalid";
        throw error;
    } finally {
        complete(outcome);
    }

    const { tokenVersion, ...user } = userData;
    const token = generateToken(user, tokenVersion);

    return res.status(200).json({
        success: true,
        message: "Login successful",
        token,
        user
    });
};

module.exports = loginUser;
