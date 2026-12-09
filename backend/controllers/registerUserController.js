const registerUser= async (req,res)=>{
    try{
    const{username,email}=req.body;
    const userData= await userService.registerUser(username,email);
    res.status(201).json({message:"User registered successfully"})
    }
    catch(error){
        res.status(500).json({message:"Error registering user",error});
    }
}

module.exports=registerUser;