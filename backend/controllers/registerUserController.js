const userService = require("../services/userServices");

const registerUser= async (req,res)=>{
    try{
        console.log("Content-Type:", req.headers["content-type"]);
        console.log("Received fields:", Object.keys(req.body || {}));

        const{name,email,password}=req.body || {};
        if(!name || !email || !password){
            return res.status(400).json({
                success:false,
                message:"Name, email and password are required"
            })
        }

        const userData= await userService.registerUser(name,email,password);
        return res.status(201).json({
            success:true,
            message:"staff registered successfully",
            user:{
                _id:userData._id,
                name:userData.name,
                email:userData.email,
                role:userData.role

            }
        });
    }
    catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        if (error.statusCode === 400 ||
            error.statusCode === 409) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Registration failed:", error.message);

        return res.status(500).json({
            success: false,
            message: "Error registering user"
        });
    }
};



module.exports=registerUser;