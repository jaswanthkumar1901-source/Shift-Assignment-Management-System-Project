
const HttpError = require("../utils/httpError");

const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(new HttpError(
                401,
                "Authentication required",
                "AUTHENTICATION_REQUIRED"
            ));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(new HttpError(
                403,
                "Access denied: insufficient permissions",
                "INSUFFICIENT_PERMISSIONS"
            ));
        }

        return next();
    };
};


module.exports = authorizeRoles;
