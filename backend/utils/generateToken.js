const jwt = require("jsonwebtoken");

const generateToken = (user, version = 0) => {
    if(!process.env.JWT_SECRET){
        throw new Error("JWT_SECRET is not configured");
    }

    const payload ={userId : user._id.toString(),
        role : user.role,
        version
    };

    const token = jwt.sign(payload,
        process.env.JWT_SECRET,{
            expiresIn: process.env.JWT_EXPIRES_IN || "8h",
            algorithm : "HS256"
        }
    );

    return token;
}

module.exports =generateToken;