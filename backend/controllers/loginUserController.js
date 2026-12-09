const userService = require("../services/userServices");
const generateToken = require("../utils/generateToken");

const loginUser = async (req, res) => {
    try {

        const { email, password } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const userData = await userService.loginUser(email,password);

        const token = generateToken(userData);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token: token,
            user: userData
        });

    } catch (error) {

        
        if (error.statusCode === 400 ||
            error.statusCode === 401) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

       
        console.error("Login failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Error logging in"
        });
    }
};

module.exports = loginUser;