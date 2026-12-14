const getCurrentUser = (req, res) => {
    return res.status(200).json({
        success: true,
        message: "User profile retrieved successfully",
        user: req.user
    });
};

module.exports = getCurrentUser;