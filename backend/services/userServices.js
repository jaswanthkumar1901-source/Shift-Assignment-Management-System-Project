 const User=require('../models/User')

const registerUser=async (userDate)=>{
    await User.create(UserData);
    User.Save();
    return res.json({message:"User registerd successfully"});
}


module.exports=registerUser;

