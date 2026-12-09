
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        console.log("REQUEST PATH:", req.originalUrl);
        console.log("RBAC DEBUG:", {
            userId: req.user?._id?.toString(),
            role: req.user?.role,
            allowedRoles
        });

        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied: insufficient permissions"
            });
        }

        next();
    };
};


module.exports = authorizeRoles;
