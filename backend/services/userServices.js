const User = require("../models/user");
const bcrypt = require("bcryptjs");

const registerUser = async (name, email, password) => {
    if (typeof name !== "string" || typeof email !== "string" ||
        typeof password !== "string") {
        const error = new Error("Invalid input data");
        error.statusCode = 400;
        throw error;
    }
    name = name.trim();
    email = email.trim().toLowerCase();

    if (name.length < 2 || name.length > 100) {
        const error = new Error(
            "Name must contain 2 to 100 characters"
        );
        error.statusCode = 400;
        throw error;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email) || email.length > 254) {
        const error = new Error("Invalid email address");
        error.statusCode = 400;
        throw error;
    }
    if (password.length < 8 || password.length > 32) {
        const error = new Error(
            "Password must be between 8 and 32 characters"
        );
        error.statusCode = 400;
        throw error;
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        const error = new Error(
            "Password exceeds the supported size limit"
        );
        error.statusCode = 400;
        throw error;
    }
    const existingUser = await User.findOne({ email });

    if (existingUser) {
        const error = new Error("Email already registered");
        error.statusCode = 409;
        throw error;
    }
    const passwordHash = await bcrypt.hash(password, 12);


    const user = await User.create({name,email,
        passwordHash,
        role: "STAFF"
    });
    return {_id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
    };
};

const loginUser = async (email,password) =>{
    if( typeof email!=="string" || typeof password !=="string"){

        const error=new Error("Invaild input data");
        error.statusCode = 400;
        throw error;
    }

    email = email.trim().toLowerCase();
    
    if(!email || !password){
        const error = new Error("Email and pasword are required");
    
    error.statusCode = 400;
    throw error;
    }

    if(password.length<8 || password.length>32 || 
        Buffer.byteLength(password,"utf8")>72
    ){
        const error = new Error("Invaild email or password");
        error.statusCode =401;
        throw error;
    }

    const user = await User.findOne({email}).select("+passwordHash")
    
    if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

  
    const isPasswordValid = await bcrypt.compare(
        password,
        user.passwordHash
    );

   
    if (!isPasswordValid) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    
    return {_id: user._id, name: user.name,
        email: user.email, role: user.role };
}
module.exports = { registerUser,loginUser };